const crypto = require("crypto");
const { makeContractPdf } = require("./pdfDocument");
const pool = require("./pool");
const asyncHandler = require("./asyncHandler");
const countryDialCodes = {
  Nigeria: "+234", Ghana: "+233", Kenya: "+254", "South Africa": "+27",
  Cameroon: "+237", Uganda: "+256", Tanzania: "+255", "United States": "+1",
  Canada: "+1", "United Kingdom": "+44", India: "+91", Pakistan: "+92",
  Philippines: "+63", Indonesia: "+62", Malaysia: "+60", Brazil: "+55",
  Mexico: "+52", Germany: "+49", France: "+33", Spain: "+34", Italy: "+39",
  Australia: "+61"
};

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

const CONTRACT_FORM_CONFIGS = {
  exclusive: {
    contractType: "exclusive",
    title: "Exclusive Contract",
    fields: [
      { key: "exclusivityAcknowledged", label: "I understand this book will be exclusive to MakNovels", type: "boolean", required: true }
    ]
  },
  non_exclusive: {
    contractType: "non_exclusive",
    title: "Non-Exclusive Contract",
    fields: [
      { key: "externalLink", label: "Existing publishing platform link", type: "url", required: true, maxLength: 2048 }
    ]
  }
};

const getContractFormConfig = asyncHandler(async (req, res) => {
  const contractType = String(req.params.type || "").replace("-", "_");
  const config = CONTRACT_FORM_CONFIGS[contractType];
  if (!config) {
    const error = new Error("Contract type not found");
    error.status = 404;
    throw error;
  }
  return res.json({ config });
});

function validatedDocumentMime(buffer, suppliedMime) {
  let actualMime = null;
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    actualMime = "image/jpeg";
  } else if (buffer.length >= 8 &&
      buffer[0] === 0x89 && buffer.toString("ascii", 1, 4) === "PNG" &&
      buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a) {
    actualMime = "image/png";
  } else if (buffer.length >= 5 && buffer.toString("ascii", 0, 5) === "%PDF-") {
    actualMime = "application/pdf";
  }
  return actualMime === suppliedMime ? actualMime : null;
}

function encryptionKey() {
  const configured = process.env.CONTRACT_DATA_ENCRYPTION_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(configured)) {
    const error = new Error("Contract data encryption is not configured");
    error.status = 503;
    throw error;
  }
  return Buffer.from(configured, "hex");
}

function encryptDetails(details) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(details), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
}

function decryptDetails(encrypted) {
  try {
    const bytes = Buffer.from(encrypted);
    if (bytes.length < 28) return null;
    const iv = bytes.subarray(0, 12);
    const tag = bytes.subarray(12, 28);
    const ciphertext = bytes.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8"));
  } catch (error) {
    return null;
  }
}

function signatureBytes(dataUrl) {
  if (typeof dataUrl !== "string" || !/^data:image\/png;base64,[a-z0-9+/]+=*$/i.test(dataUrl)) {
    badRequest("A PNG signature image is required");
  }
  const bytes = Buffer.from(dataUrl.slice("data:image/png;base64,".length), "base64");
  if (
    bytes.length < 100 || bytes.length > 256 * 1024 ||
    bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a"
  ) {
    badRequest("The signature image is invalid or too large");
  }
  return bytes;
}

const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) badRequest("Choose an ID document to upload");
  if (!["image/jpeg", "image/png", "application/pdf"].includes(req.file.mimetype)) {
    badRequest("ID documents must be JPG, PNG or PDF files");
  }
  const mimeType = validatedDocumentMime(req.file.buffer, req.file.mimetype);
  if (!mimeType) badRequest("The uploaded ID document is invalid or its file type does not match");

  const bookId = Number(req.body.bookId);
  if (!Number.isSafeInteger(bookId) || bookId < 1) {
    badRequest("A valid book is required for this contract document");
  }
  const ownership = await pool.query(
    `SELECT b.id
     FROM books b
     WHERE b.id = $1 AND b.author_id = $2
       AND (
         SELECT COALESCE(SUM(c.word_count), 0)
         FROM chapters c
         WHERE c.book_id = b.id AND c.status = 'published'
       ) >= 5000
       AND EXISTS (
         SELECT 1 FROM uploaded_images image
         WHERE image.id = b.cover_asset_id AND image.owner_id = b.author_id
           AND image.validated_at IS NOT NULL
           AND image.mime_type IN ('image/jpeg', 'image/png', 'image/webp')
       )`,
    [bookId, req.user.id]
  );
  if (!ownership.rowCount) {
    const error = new Error("The book must belong to you and have at least 5,000 published words");
    error.status = 403;
    throw error;
  }

  const side = req.body.side;
  if (!["front", "back", "passport"].includes(side)) {
    badRequest("Document side must be front, back or passport");
  }

  const hash = crypto.createHash("sha256").update(req.file.buffer).digest("hex");
  const inserted = await pool.query(
    `INSERT INTO contract_documents
       (owner_id, book_id, document_side, original_name, mime_type,
        byte_size, sha256, document_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, document_side, mime_type, byte_size, validated_at`,
    [
      req.user.id,
      bookId,
      side,
      req.file.originalname.split(/[\\/]/).pop().slice(0, 255),
      mimeType,
      req.file.size,
      hash,
      req.file.buffer
    ]
  );
  const document = inserted.rows[0];
  return res.status(201).json({
    document: {
      id: document.id,
      side: document.document_side,
      mimeType: document.mime_type,
      byteSize: document.byte_size,
      validated: Boolean(document.validated_at),
      url: `/api/contracts/documents/${document.id}`
    }
  });
});

const getDocument = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    const error = new Error("Document not found");
    error.status = 404;
    throw error;
  }
  const result = await pool.query(
    `SELECT owner_id, mime_type, document_data
     FROM contract_documents
     WHERE id = $1`,
    [id]
  );
  if (!result.rowCount) {
    const error = new Error("Document not found");
    error.status = 404;
    throw error;
  }
  const document = result.rows[0];
  const owner = String(document.owner_id) === String(req.user.id);
  const admin = ["admin", "superadmin"].includes(req.user.role);
  if (!owner && !admin) {
    const error = new Error("You are not authorized to access this ID document");
    error.status = 403;
    throw error;
  }
  res.set({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff"
  });
  return res.type(document.mime_type).send(document.document_data);
});

const submitApplication = asyncHandler(async (req, res) => {
  const bookId = Number(req.body.bookId);
  if (!Number.isSafeInteger(bookId) || bookId < 1) badRequest("A valid book is required");
  if (req.body.agreementAccepted !== true) badRequest("Accept the Author Agreement before submitting");

  const details = req.body.details;
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    badRequest("Contract application details are required");
  }
  const requiredText = [
    ["email", 254], ["fullName", 100], ["penName", 60], ["documentType", 40],
    ["documentNumber", 100], ["country", 80], ["address", 300], ["city", 100],
    ["state", 100], ["postalCode", 30], ["phoneCountryCode", 12], ["phoneNumber", 30],
    ["plannedLength", 40], ["averageChapterWords", 40], ["updateRate", 40]
  ];
  for (const [field, max] of requiredText) {
    if (typeof details[field] !== "string" || !details[field].trim() || details[field].length > max) {
      badRequest(`${field} is required and must be no longer than ${max} characters`);
    }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) badRequest("A valid email is required");
  if (details.email.trim().toLowerCase() !== String(req.user.email || "").toLowerCase()) {
    badRequest("The contract email must match your signed-in account");
  }
  if (!["ID card", "Driver's License", "Passport"].includes(details.documentType)) {
    badRequest("Choose a supported identity document type");
  }
  if (details.country === "Other") {
    if (!/^\+[1-9]\d{0,3}$/.test(details.phoneCountryCode)) badRequest("Enter a valid international country code");
  } else if (countryDialCodes[details.country] !== details.phoneCountryCode) {
    badRequest("The phone country code must match the selected country");
  }
  if (!/^[0-9+().\-\s]{5,30}$/.test(details.phoneNumber)) badRequest("Enter a valid phone number");
  if (details.ageConfirmed !== true) badRequest("Age confirmation is required");
  if (typeof details.outline !== "string" || details.outline.length > 120000) {
    badRequest("The outline must be text no longer than 120000 characters");
  }
  if (typeof details.externalLink !== "string" || details.externalLink.length > 2048) {
    badRequest("The external platform link is invalid");
  }
  const contractType = req.body.contractType;
  if (!["exclusive", "non_exclusive"].includes(contractType)) badRequest("Choose a valid contract type");
  if (contractType === "exclusive" &&
      details.exclusivityAcknowledged !== true) {
    badRequest("Exclusivity acknowledgement is required");
  }
  if (contractType === "non_exclusive") {
    if (!/^https?:\/\//i.test(details.externalLink || "") ||
        details.externalLink.length > 2048) {
      badRequest("A valid existing platform link is required for a non-exclusive application");
    }
  }

  const ownership = await pool.query(
    `SELECT b.id FROM books b
     WHERE b.id = $1 AND b.author_id = $2
       AND (SELECT COALESCE(SUM(c.word_count), 0)
            FROM chapters c
            WHERE c.book_id = b.id AND c.status = 'published') >= 5000
       AND EXISTS (
         SELECT 1 FROM uploaded_images image
         WHERE image.id = b.cover_asset_id AND image.owner_id = b.author_id
           AND image.validated_at IS NOT NULL
           AND image.mime_type IN ('image/jpeg', 'image/png', 'image/webp')
       )`,
    [bookId, req.user.id]
  );
  if (!ownership.rowCount) {
    const error = new Error("The book must belong to you and have at least 5,000 published words");
    error.status = 403;
    throw error;
  }

  const documentIds = Array.isArray(req.body.documentIds)
    ? [...new Set(req.body.documentIds.map(Number))]
    : [];
  const expectedSides = details.documentType === "Passport"
    ? ["passport"]
    : ["front", "back"];
  if (documentIds.length !== expectedSides.length ||
      documentIds.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    badRequest("Upload all required identity document images before submitting");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const documents = await client.query(
      `SELECT id, document_side FROM contract_documents
       WHERE id = ANY($1::bigint[]) AND owner_id = $2 AND book_id = $3
         AND validated_at IS NOT NULL
       FOR UPDATE`,
      [documentIds, req.user.id, bookId]
    );
    if (documents.rowCount !== documentIds.length ||
        expectedSides.some((side) => !documents.rows.some((document) => document.document_side === side))) {
      badRequest("Uploaded identity documents are invalid or do not belong to this book");
    }

    const inserted = await client.query(
      `INSERT INTO contract_applications
         (owner_id, book_id, contract_type, details_encrypted)
       VALUES ($1, $2, $3, $4)
       RETURNING id, book_id, contract_type, status, submitted_at`,
      [req.user.id, bookId, contractType, encryptDetails(details)]
    );
    const application = inserted.rows[0];
    await client.query(
      `UPDATE contract_documents SET application_id = $1
       WHERE id = ANY($2::bigint[]) AND owner_id = $3`,
      [application.id, documentIds, req.user.id]
    );
    await client.query("COMMIT");
    return res.status(201).json({ application });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const resubmitApplication = asyncHandler(async (req, res) => {
  const applicationId = Number(req.params.id);
  if (!Number.isSafeInteger(applicationId) || applicationId < 1) {
    badRequest("A valid application is required");
  }
  const responseText = typeof req.body.response === "string" ? req.body.response.trim() : "";
  if (!responseText) badRequest("Provide the requested information before resubmitting");
  if (responseText.length > 120000) badRequest("The resubmission response is too long");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const application = await client.query(
      `SELECT id, owner_id, book_id, status, information_request
       FROM contract_applications
       WHERE id = $1
       FOR UPDATE`,
      [applicationId]
    );
    if (!application.rowCount) {
      const error = new Error("Contract application not found");
      error.status = 404;
      throw error;
    }
    if (String(application.rows[0].owner_id) !== String(req.user.id)) {
      const error = new Error("Only the applicant author may resubmit this application");
      error.status = 403;
      throw error;
    }
    if (application.rows[0].status !== "information_requested") {
      const error = new Error(
        "This application is not awaiting an author resubmission"
      );
      error.status = 409;
      throw error;
    }
    const updated = await client.query(
      `UPDATE contract_applications
       SET status = 'under_review',
           information_response = $1,
           information_response_at = NOW(),
           resubmitted_at = NOW(),
           reviewed_at = NULL,
           reviewed_by = NULL
       WHERE id = $2
       RETURNING id, status, resubmitted_at, information_response_at`,
      [responseText, applicationId]
    );
    await client.query(
      `INSERT INTO contract_application_history
         (application_id, event, actor_id, details)
       VALUES ($1, 'author_resubmitted', $2, $3::jsonb)`,
      [applicationId, req.user.id,
       JSON.stringify({ response: responseText, originalRequest: application.rows[0].information_request })]
    );
    await client.query(
      `INSERT INTO application_notifications
         (user_id, title, body, page, application_type, application_id)
       SELECT id, 'Application resubmitted',
              'The author has provided the requested information and returned the application to the review queue.',
              'applications', 'contract', $1
       FROM users WHERE role IN ('admin', 'superadmin')`,
      [applicationId]
    );
    await client.query("COMMIT");
    return res.json({ application: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listMyApplications = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT a.id, a.book_id, a.contract_type, a.status, a.submitted_at, a.reviewed_at,
            a.review_notes, a.information_request, a.information_request_at,
            a.information_response, a.information_response_at, a.resubmitted_at,
            bc.id AS contract_id, bc.status AS contract_status,
            bc.contract_type AS offer_contract_type, bc.agreement_text,
            bc.signed_at, bc.contract_downloaded_at,
            encode(bc.author_signature, 'base64') AS author_signature_base64,
            encode(bc.editor_signature, 'base64') AS administrator_signature_base64,
            bc.author_signed_name, bc.admin_signed_name,
            bc.author_signed_at, bc.editor_signed_at,
            COALESCE((
              SELECT json_agg(json_build_object(
                'status', history.status, 'note', history.note,
                'created_at', history.created_at
              ) ORDER BY history.created_at, history.id)
              FROM contract_status_history history
              WHERE history.contract_id = bc.id
            ), '[]') AS contract_history
     FROM contract_applications a
     LEFT JOIN book_contracts bc ON bc.application_id = a.id
     WHERE a.owner_id = $1
     ORDER BY a.submitted_at DESC`,
    [req.user.id]
  );
  return res.json({ applications: result.rows });
});

const reviewApplication = asyncHandler(async (req, res) => {
  const applicationId = Number(req.params.id);
  if (!Number.isSafeInteger(applicationId) || applicationId < 1) badRequest("A valid application is required");
  const decision = req.body.decision;
  const rejectionReason = typeof req.body.rejectionReason === "string" ? req.body.rejectionReason.trim() : "";
  const offeredContractType = req.body.contractType;
  if (!["in_review", "approve", "reject", "request_information"].includes(decision)) {
    badRequest("Choose in_review, approve, reject or request_information");
  }
  if (["reject", "request_information"].includes(decision) && !rejectionReason) {
    badRequest(decision === "reject"
      ? "A rejection reason is required"
      : "Explain what additional information is required");
  }
  if (rejectionReason.length > 2000) badRequest("Rejection reason must be 2000 characters or fewer");
  if (decision === "approve" && !["exclusive", "non_exclusive"].includes(offeredContractType)) {
    badRequest("Choose the contract type to offer");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT a.id, a.book_id, a.owner_id, a.contract_type, a.status, a.details_encrypted,
             b.title, b.synopsis, u.full_name, u.username,
             (SELECT COALESCE(SUM(c.word_count), 0) FROM chapters c
              WHERE c.book_id = b.id AND c.status = 'published') AS published_words,
             EXISTS (
               SELECT 1 FROM uploaded_images image
               WHERE image.id = b.cover_asset_id AND image.owner_id = a.owner_id
                 AND image.validated_at IS NOT NULL
                 AND image.mime_type IN ('image/jpeg', 'image/png', 'image/webp')
             ) AS valid_cover,
             COALESCE((
               SELECT json_agg(json_build_object('side', d.document_side))
               FROM contract_documents d
               WHERE d.application_id = a.id AND d.owner_id = a.owner_id
                 AND d.validated_at IS NOT NULL
             ), '[]') AS documents
       FROM contract_applications a
       JOIN books b ON b.id = a.book_id
      LEFT JOIN users u ON u.id = a.owner_id AND b.author_id = u.id
       WHERE a.id = $1
       FOR UPDATE OF a`,
      [applicationId]
    );
    if (!result.rowCount) {
      const error = new Error("Contract application not found");
      error.status = 404;
      throw error;
    }
    const application = result.rows[0];
    if (!application.owner_id || !application.full_name || !application.username) {
      const error = new Error("This application has no active author account and cannot be approved");
      error.status = 409;
      throw error;
    }
    if (!["pending", "submitted", "under_review", "in_review", "information_requested"].includes(application.status)) {
      const error = new Error(
        application.status === "approved"
          ? "A contract has already been offered for this application"
          : `This application cannot be reviewed because its status is ${application.status}`
      );
      error.status = 409;
      throw error;
    }
    if (decision === "approve" && (Number(application.published_words) < 5000 || !application.valid_cover)) {
      const error = new Error("The book must retain a valid cover and at least 5,000 published words");
      error.status = 409;
      throw error;
    }
    if (decision !== "in_review") {
      const read = await client.query(
        `SELECT 1
         FROM contract_application_chapter_views
         WHERE application_id = $1 AND book_id = $2 AND administrator_id = $3
         LIMIT 1`,
        [applicationId, application.book_id, req.user.id]
      );
      if (!read.rowCount) {
        const error = new Error("Open and read at least one applicant chapter in Author Center before deciding");
        error.status = 409;
        throw error;
      }
    }
    if (decision === "approve") {
      const details = application.details_encrypted
        ? decryptDetails(application.details_encrypted)
        : null;
      const requiredSides = details && details.documentType === "Passport"
        ? ["passport"]
        : ["front", "back"];
      const actualSides = Array.isArray(application.documents)
        ? application.documents.map((document) => document.side)
        : [];
      if (actualSides.length !== requiredSides.length ||
          requiredSides.some((side) => !actualSides.includes(side))) {
        const error = new Error("Review all valid identity documents before approving this application");
        error.status = 409;
        throw error;
      }
    }
    const nextStatus = decision === "approve"
      ? "approved"
      : decision === "reject"
        ? "rejected"
        : decision === "request_information"
          ? "information_requested"
          : "in_review";
    const updated = await client.query(
      `UPDATE contract_applications
       SET status = $1,
           reviewed_by = $2,
           reviewed_at = NOW(),
           review_notes = CASE WHEN $5 = 'rejected' THEN $3 ELSE review_notes END,
           information_request = CASE WHEN $5 = 'request_information' THEN $3 ELSE information_request END,
           information_request_at = CASE WHEN $5 = 'request_information' THEN NOW() ELSE information_request_at END
       WHERE id = $4
       RETURNING id, status, reviewed_at`,
      [nextStatus, req.user.id, rejectionReason, applicationId, decision]
    );
    await client.query(
      `INSERT INTO application_decisions
         (application_type, application_id, administrator_id, decision, reason)
       VALUES ('contract', $1, $2, $3, $4)`,
      [applicationId, req.user.id, nextStatus === "in_review" ? "in_review" : nextStatus, rejectionReason]
    );
    await client.query(
      `INSERT INTO contract_application_history
         (application_id, event, actor_id, details)
       VALUES ($1, $2, $3, $4::jsonb)`,
      [applicationId, `application_${nextStatus}`, req.user.id,
       JSON.stringify({ reason: rejectionReason, contractType: offeredContractType || null })]
    );
    await client.query(
      `INSERT INTO administrative_audit_log (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, 'contract_application', $3, $4::jsonb)`,
      [req.user.id, `application_${nextStatus}`, applicationId, JSON.stringify({ reason: rejectionReason })]
    );
    let contract = null;
    if (decision === "approve") {
      const existingContract = await client.query(
        `SELECT id, status FROM book_contracts
         WHERE application_id = $1 OR book_id = $2
         ORDER BY id DESC LIMIT 1`,
        [applicationId, application.book_id]
      );
      if (existingContract.rowCount) {
        const error = new Error(
          existingContract.rows[0].status === "terminated" || existingContract.rows[0].status === "declined"
            ? "A prior contract exists; create no duplicate offer"
            : "A contract offer already exists for this application"
        );
        error.status = 409;
        throw error;
      }
      const templateResult = await client.query(
        `SELECT template_text, version
         FROM contract_template_versions
         WHERE template_key = $1 AND is_active = TRUE
         ORDER BY version DESC LIMIT 1`,
        [offeredContractType]
      );
      if (!templateResult.rowCount) {
        const error = new Error("No active contract template is configured for this contract type");
        error.status = 409;
        throw error;
      }
      const details = decryptDetails(application.details_encrypted);
      const template = templateResult.rows[0];
      const companyResult = await client.query(
        `SELECT company_legal_name, registered_address, governing_jurisdiction
         FROM maknovels_contract_settings WHERE singleton = TRUE`
      );
      const company = companyResult.rows[0] || {};
      const contractCode = `MN-${application.id}-${new Date().getUTCFullYear()}`;
      const tokens = {
        contract_code: contractCode,
        date: new Date().toISOString().slice(0, 10),
        agreement_date: new Date().toISOString().slice(0, 10),
        author_full_name: details.fullName || application.full_name || application.username,
        author_pen_name: details.penName || application.username,
        author_email: details.email || "",
        author_country: details.country || "",
        author_phone: `${details.phoneCountryCode || ""} ${details.phoneNumber || ""}`.trim(),
        book_title: application.title,
        senior_editor: String(req.user.full_name || req.user.username || "").trim(),
        administrator_name: String(req.user.full_name || req.user.username || "").trim(),
        company_legal_name: company.company_legal_name || "[Company legal name pending configuration]",
        company_address: company.registered_address || "[Registered address pending configuration]",
        governing_jurisdiction: company.governing_jurisdiction || "[Governing jurisdiction pending configuration]",
        id_category: details.documentType || "",
        id_number: details.documentNumber || "",
        application_id: String(application.id),
        effective_date: "Date of Administrator countersignature",
        author_signed_date: "[date of Author signature]",
        admin_signed_date: "[date of Administrator signature]"
      };
      const generatedDocument = template.template_text.replace(
        /\{\{([a-z_]+)\}\}/g,
        (match, key) => String(tokens[key] === undefined ? match : tokens[key]).replace(/[<>]/g, "")
      );
      const documentHash = crypto.createHash("sha256").update(generatedDocument, "utf8").digest("hex");
      const inserted = await client.query(
        `INSERT INTO book_contracts
           (application_id, book_id, author_id, contract_type, status, agreement_text,
            template_key, template_version, generated_document, document_sha256)
         VALUES ($1, $2, $3, $4, 'offered', $5, $6, $7, $8, $9)
         RETURNING id, status, contract_type, template_version`,
        [
          application.id,
          application.book_id,
          application.owner_id,
          offeredContractType,
          generatedDocument,
          offeredContractType,
          template.version,
          generatedDocument,
          documentHash
        ]
      );
      contract = inserted.rows[0];
      await client.query(
        `INSERT INTO contract_status_history (contract_id, status, actor_id)
         VALUES ($1, 'offered', $2)`,
        [contract.id, req.user.id]
      );
      await client.query(
        `UPDATE contract_applications
         SET status = 'approved'
         WHERE id = $1`,
        [applicationId]
      );
      await client.query(
        `INSERT INTO application_notifications
           (user_id, title, body, page, application_type, application_id)
         VALUES ($1, 'Contract accepted',
                 'Your contract offer is ready. Review the complete selected contract rules in Author Center and sign only if you agree.',
                 'contracts', 'contract', $2)`,
        [application.owner_id, applicationId]
      );
    } else if (decision === "reject") {
      await client.query(
        `INSERT INTO application_notifications
           (user_id, title, body, page, application_type, application_id)
         VALUES ($1, 'Contract application rejected',
                 $2, 'contracts', 'contract', $3)`,
        [application.owner_id, `Your contract application was rejected: ${rejectionReason}`, applicationId]
      );
    } else if (decision === "request_information") {
      await client.query(
        `INSERT INTO application_notifications
           (user_id, title, body, page, application_type, application_id)
         VALUES ($1, 'More information requested',
                 $2, 'contracts', 'contract', $3)`,
        [application.owner_id, rejectionReason, applicationId]
      );
    } else {
      await client.query(
        `INSERT INTO application_notifications
           (user_id, title, body, page, application_type, application_id)
         VALUES ($1, 'Contract application under review',
                 'Your contract application is now under review by MakNovels.',
                 'contracts', 'contract', $2)`,
        [application.owner_id, applicationId]
      );
    }
    await client.query("COMMIT");
    return res.json({ application: updated.rows[0], contract });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const signContract = asyncHandler(async (req, res) => {
  const contractId = Number(req.params.id);
  if (!Number.isSafeInteger(contractId) || contractId < 1) badRequest("A valid contract is required");
  if (req.body.accepted !== true) badRequest("Accept the complete contract terms before signing");
  const signature = signatureBytes(req.body.signature);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const author = await client.query(
      "SELECT full_name, username FROM users WHERE id = $1",
      [req.user.id]
    );
    if (!author.rowCount) {
      const error = new Error("Author account not found");
      error.status = 404;
      throw error;
    }
    const authorName = String(author.rows[0].full_name || author.rows[0].username || "").trim();
    if (!authorName) {
      const error = new Error("A registered author name is required to sign");
      error.status = 409;
      throw error;
    }
    const result = await client.query(
      `UPDATE book_contracts
       SET author_signature = $1, author_signed_at = NOW(), author_signed_name = $2,
           status = 'author_signed'
       WHERE id = $3 AND author_id = $4 AND status = 'offered'
       RETURNING id, status, author_signed_at, author_signed_name, agreement_text,
                 editor_signed_by, application_id, book_id`,
      [signature, authorName, contractId, req.user.id]
    );
    if (!result.rowCount) {
      const error = new Error("This contract is not awaiting the author's signature");
      error.status = 409;
      throw error;
    }
    await client.query(
      `UPDATE contract_applications
       SET status = 'author_signed'
       WHERE id = $1`,
      [result.rows[0].application_id]
    );
    await client.query(
      `INSERT INTO contract_status_history (contract_id, status, actor_id)
       VALUES ($1, 'author_signed', $2)`,
      [contractId, req.user.id]
    );
    await client.query(
      `INSERT INTO application_notifications (user_id, title, body, page, application_type, application_id)
       SELECT id, 'Author signed contract', 'The author signed the offer. Please review and countersign it.', 'applications', 'contract', $1
       FROM users WHERE role IN ('admin', 'superadmin')`,
      [result.rows[0].application_id]
    );
    await client.query("COMMIT");
    return res.json({ contract: result.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const downloadContractPdf = asyncHandler(async (req, res) => {
  const contractId = Number(req.params.id);
  if (!Number.isSafeInteger(contractId) || contractId < 1) badRequest("A valid contract is required");
  const result = await pool.query(
    `SELECT bc.id, bc.application_id, bc.author_id, bc.contract_type,
            bc.template_version, bc.agreement_text, bc.status, bc.author_signed_name,
            bc.author_signed_at, bc.admin_signed_name, bc.editor_signed_at,
            bc.final_signed_document, bc.final_document_sha256,
            b.title AS book_title
     FROM book_contracts bc
     JOIN books b ON b.id = bc.book_id
     WHERE bc.id = $1 AND bc.author_id = $2 AND bc.status = 'signed'`,
    [contractId, req.user.id]
  );
  if (!result.rowCount) {
    const error = new Error("The fully signed contract PDF is not available for this account");
    error.status = 404;
    throw error;
  }
  const contract = result.rows[0];
  const generatedPdf = makeContractPdf({
    agreement: contract.agreement_text,
    bookTitle: contract.book_title,
    contractType: contract.contract_type,
    version: contract.template_version,
    authorName: contract.author_signed_name,
    authorSignedAt: contract.author_signed_at,
    adminName: contract.admin_signed_name,
    adminSignedAt: contract.editor_signed_at
  });
  const pdf = contract.final_signed_document || generatedPdf;
  const documentHash = crypto.createHash("sha256").update(pdf).digest("hex");
  if (contract.final_document_sha256 && contract.final_document_sha256 !== documentHash) {
    const error = new Error("The stored signed contract PDF failed its integrity check");
    error.status = 500;
    throw error;
  }
  await pool.query(
    `UPDATE book_contracts
     SET contract_downloaded_at = COALESCE(contract_downloaded_at, NOW()),
         final_signed_document = COALESCE(final_signed_document, $3),
         final_document_sha256 = COALESCE(final_document_sha256, $4)
     WHERE id = $1 AND author_id = $2 AND status = 'signed'`,
    [contractId, req.user.id, pdf, documentHash]
  );
  const fileName = `MakNovels-${String(contract.contract_type).replace(/[^a-z_]/g, "")}-contract-${contract.id}.pdf`;
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${fileName}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Document-SHA256": documentHash
  });
  return res.send(pdf);
});

const requestBookCompletion = asyncHandler(async (req, res) => {
  const bookId = Number(req.params.bookId);
  if (!Number.isSafeInteger(bookId) || bookId < 1) badRequest("A valid book is required");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT bc.id AS contract_id, bc.application_id, bc.contract_downloaded_at,
              b.id, b.author_completed_at, b.completed_at, b.title
       FROM books b
       JOIN book_contracts bc ON bc.book_id = b.id AND bc.status = 'signed'
       WHERE b.id = $1 AND b.author_id = $2
       FOR UPDATE OF b, bc`,
      [bookId, req.user.id]
    );
    if (!result.rowCount) {
      const error = new Error("A fully countersigned contract is required before completing this book");
      error.status = 409;
      throw error;
    }
    const book = result.rows[0];
    if (!book.contract_downloaded_at) {
      const error = new Error("Download the final signed contract PDF before requesting book completion");
      error.status = 409;
      throw error;
    }
    if (book.completed_at) {
      const error = new Error("This book has already been completed and approved");
      error.status = 409;
      throw error;
    }
    const requested = await client.query(
      `UPDATE books SET author_completed_at = COALESCE(author_completed_at, NOW())
       WHERE id = $1
       RETURNING author_completed_at`,
      [bookId]
    );
    if (!book.author_completed_at) {
      await client.query(
        `INSERT INTO application_notifications
           (user_id, title, body, page, application_type, application_id)
         SELECT id, 'Book completion requested',
                $1, 'applications', 'contract', $2
         FROM users WHERE role IN ('admin', 'superadmin')`,
        [`The author requested completion review for "${book.title}".`, book.application_id]
      );
      await client.query(
        `INSERT INTO contract_status_history (contract_id, status, actor_id, note)
         VALUES ($1, 'completion_requested', $2, 'Author requested completion review')`,
        [book.contract_id, req.user.id]
      );
    }
    await client.query("COMMIT");
    return res.json({ book: { id: bookId, author_completed_at: requested.rows[0].author_completed_at } });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const countersignContract = asyncHandler(async (req, res) => {
  const contractId = Number(req.params.id);
  if (!Number.isSafeInteger(contractId) || contractId < 1) badRequest("A valid contract is required");
  if (req.body.accepted !== true) badRequest("Confirm the reviewed contract before countersigning");
  const signature = signatureBytes(req.body.signature);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const admin = await client.query(
      "SELECT full_name, username FROM users WHERE id = $1",
      [req.user.id]
    );
    if (!admin.rowCount) {
      const error = new Error("Administrator account not found");
      error.status = 404;
      throw error;
    }
    const registeredName = String(admin.rows[0].full_name || admin.rows[0].username || "").trim();
    if (!registeredName) {
      const error = new Error("A registered administrator name is required to sign");
      error.status = 409;
      throw error;
    }
    const result = await client.query(
      `UPDATE book_contracts
       SET editor_signature = $1, editor_signed_by = $2, editor_signed_at = NOW(),
           admin_signed_name = $3, status = 'signed', signed_at = NOW()
       WHERE id = $4 AND status = 'author_signed'
       RETURNING id, status, editor_signed_by, editor_signed_at, admin_signed_name,
                 template_version, agreement_text, author_id, application_id, book_id,
                 contract_type, author_signed_name, author_signed_at,
                 (SELECT title FROM books WHERE id = book_contracts.book_id) AS book_title`,
      [signature, req.user.id, registeredName, contractId]
    );
    if (!result.rowCount) {
      const error = new Error("This contract is not awaiting an administrator signature");
      error.status = 409;
      throw error;
    }
    const contract = result.rows[0];
    const finalDocument = makeContractPdf({
      agreement: contract.agreement_text,
      bookTitle: contract.book_title,
      contractType: contract.contract_type,
      version: contract.template_version,
      authorName: contract.author_signed_name,
      authorSignedAt: contract.author_signed_at,
      adminName: contract.admin_signed_name,
      adminSignedAt: contract.editor_signed_at
    });
    const finalDocumentHash = crypto.createHash("sha256").update(finalDocument).digest("hex");
    await client.query(
      `UPDATE book_contracts
       SET final_signed_document = $1, final_document_sha256 = $2
       WHERE id = $3`,
      [finalDocument, finalDocumentHash, contractId]
    );
    await client.query(
      `UPDATE contract_applications
       SET status = 'fully_executed'
       WHERE id = $1`,
      [contract.application_id]
    );
    await client.query(
      `INSERT INTO contract_status_history (contract_id, status, actor_id)
       VALUES ($1, 'signed', $2)`,
      [contractId, req.user.id]
    );
    await client.query(
      `INSERT INTO administrative_audit_log
         (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, 'contract_countersigned', 'book_contract', $2, $3::jsonb)`,
      [req.user.id, contractId, JSON.stringify({ finalDocumentSha256: finalDocumentHash })]
    );
    await client.query(
      `INSERT INTO application_notifications
         (user_id, title, body, page, application_type, application_id)
       VALUES ($1, 'Contract fully executed',
               'The editor has signed. Download the final agreement, then select Complete Book to request publication review.',
               'contracts', 'contract', $2)`,
      [contract.author_id, contract.application_id]
    );
    await client.query("COMMIT");
    return res.json({ contract, publication: { published: false, outstanding: [] } });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listContractsAwaitingPublicationApproval = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT bc.id AS contract_id, bc.application_id, bc.book_id, bc.contract_type,
            bc.template_version, bc.signed_at, b.title AS book_title,
            b.synopsis, b.genre, b.status AS book_status,
            b.author_completed_at, b.discovery_section,
            b.publication_block_reason,
            u.username AS author_name, u.email AS author_email,
            (SELECT COALESCE(SUM(c.word_count), 0)::int FROM chapters c
             WHERE c.book_id = b.id AND c.status = 'published') AS published_words,
            EXISTS (
              SELECT 1 FROM uploaded_images i
              WHERE i.id = b.cover_asset_id AND i.owner_id = b.author_id
                AND i.validated_at IS NOT NULL
                AND i.mime_type IN ('image/jpeg', 'image/png', 'image/webp')
            ) AS valid_cover
     FROM book_contracts bc
     JOIN contract_applications a ON a.id = bc.application_id
     JOIN books b ON b.id = bc.book_id
     JOIN users u ON u.id = bc.author_id
     WHERE bc.status = 'signed'
       AND a.status = 'fully_executed'
       AND b.publication_approved_at IS NULL
       AND b.status <> 'published'
       AND b.author_completed_at IS NOT NULL
     ORDER BY bc.signed_at`,
  );
  return res.json({ contracts: result.rows });
});

const approveContractPublication = asyncHandler(async (req, res) => {
  const contractId = Number(req.params.id);
  if (!Number.isSafeInteger(contractId) || contractId < 1) {
    badRequest("A valid contract is required");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT bc.id, bc.application_id, bc.author_id, bc.book_id, bc.status,
              bc.author_signature, bc.author_signed_at,
              bc.editor_signature, bc.editor_signed_at, bc.signed_at,
              a.status AS application_status, b.status AS book_status, b.is_hidden,
              b.author_completed_at,
              b.publication_block_reason,
              b.title, b.synopsis, b.genre,
              (SELECT COALESCE(SUM(c.word_count), 0)::int FROM chapters c
               WHERE c.book_id = b.id AND c.status = 'published') AS published_words,
              EXISTS (
                SELECT 1 FROM uploaded_images i
                WHERE i.id = b.cover_asset_id AND i.owner_id = b.author_id
                  AND i.validated_at IS NOT NULL
                  AND i.mime_type IN ('image/jpeg', 'image/png', 'image/webp')
              ) AS valid_cover
       FROM book_contracts bc
       JOIN contract_applications a ON a.id = bc.application_id
       JOIN books b ON b.id = bc.book_id
       WHERE bc.id = $1
       FOR UPDATE OF bc, b`,
      [contractId]
    );
    if (!result.rowCount) {
      const error = new Error("Contract not found");
      error.status = 404;
      throw error;
    }
    const contract = result.rows[0];
    if (
      contract.status !== "signed" ||
      contract.application_status !== "fully_executed" ||
      !contract.author_signature || !contract.author_signed_at ||
      !contract.editor_signature || !contract.editor_signed_at || !contract.signed_at
    ) {
      const error = new Error("Both valid signatures are required before publication approval");
      error.status = 409;
      throw error;
    }
    if (!contract.author_completed_at) {
      const error = new Error("The author has not requested Complete Book review yet");
      error.status = 409;
      throw error;
    }
    const outstanding = [];
    if (!String(contract.title || "").trim()) outstanding.push("A Book title");
    if (!String(contract.synopsis || "").trim()) outstanding.push("A Book synopsis");
    if (!String(contract.genre || "").trim()) outstanding.push("A Book genre");
    if (!contract.valid_cover) outstanding.push("A valid Book cover");
    if (Number(contract.published_words) < 5000) outstanding.push("At least 5,000 published words");
    if (contract.is_hidden) outstanding.push("Remove the Book from hidden/archived status");
    if (outstanding.length) {
      const message = `Publication outstanding: ${outstanding.join("; ")}. Complete the listed steps and request administrator review again; no new signature is needed.`;
      if (contract.publication_block_reason !== message) {
        await client.query(
          "UPDATE books SET publication_block_reason = $1 WHERE id = $2",
          [message, contract.book_id]
        );
        await client.query(
          `INSERT INTO application_notifications
             (user_id, title, body, page, application_type, application_id)
           VALUES ($1, 'Publication needs attention', $2, 'contracts', 'contract', $3)`,
          [contract.author_id, message, contract.application_id]
        );
        await client.query(
          `INSERT INTO contract_status_history (contract_id, status, actor_id, note)
           VALUES ($1, 'publication_blocked', $2, $3)`,
          [contractId, req.user.id, message]
        );
      }
      await client.query("COMMIT");
      return res.status(409).json({ message, outstanding });
    }
    if (contract.book_status === "published") {
      const error = new Error("This Book has already been published");
      error.status = 409;
      throw error;
    }
    const discoverySection = req.body.discoverySection;
    const allowedSections = ["Discover", "New", "Romance", "Werewolves", "Fantasy", "MM", "Urban"];
    if (!allowedSections.includes(discoverySection)) {
      badRequest("Select the Discover section for the completed book");
    }
    const updated = await client.query(
      `UPDATE books
       SET status = 'published', publication_approved_at = NOW(),
           publication_approved_by = $1, completed_at = NOW(),
           completed_by = $1, discovery_section = $2,
           discovery_featured_until = NOW() + INTERVAL '8 hours',
           publication_block_reason = ''
       WHERE id = $3 AND status <> 'published' AND is_hidden = FALSE
         AND publication_approved_at IS NULL
       RETURNING id, status, publication_approved_at, completed_at,
                 discovery_section, discovery_featured_until`,
      [req.user.id, discoverySection, contract.book_id]
    );
    if (!updated.rowCount) {
      const error = new Error("Publication has already been approved or the Book is unavailable");
      error.status = 409;
      throw error;
    }
    await client.query(
      `INSERT INTO application_notifications
         (user_id, title, body, page, application_type, application_id)
       VALUES ($1, 'YOUR BOOK IS NOW LIVE!', 'Both parties have signed the agreement and the Book has been published on MakNovels.', 'book', 'contract', $2)`,
      [contract.author_id, contract.application_id]
    );
    await client.query(
      `INSERT INTO contract_status_history (contract_id, status, actor_id, note)
       VALUES ($1, 'published', $2, 'Separate Administrator publication approval')`,
      [contractId, req.user.id]
    );
    await client.query(
      `INSERT INTO administrative_audit_log (actor_id, action, entity_type, entity_id)
       VALUES ($1, 'book_publication_approved', 'book', $2)`,
      [req.user.id, contract.book_id]
    );
    await client.query("COMMIT");
    return res.json({ book: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const declineContractOffer = asyncHandler(async (req, res) => {
  const contractId = Number(req.params.id);
  if (!Number.isSafeInteger(contractId) || contractId < 1) badRequest("A valid contract is required");
  const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
  if (reason.length > 1000) badRequest("The reason must be 1000 characters or fewer");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE book_contracts
       SET status = 'declined'
       WHERE id = $1 AND author_id = $2 AND status = 'offered'
       RETURNING id, application_id, book_id`,
      [contractId, req.user.id]
    );
    if (!result.rowCount) {
      const error = new Error("This offer cannot be declined because it is unavailable or already signed");
      error.status = 409;
      throw error;
    }
    const contract = result.rows[0];
    await client.query(
      `UPDATE contract_applications
       SET status = 'rejected', review_notes = $1
       WHERE id = $2`,
      [reason ? `Offer declined by author: ${reason}` : "Offer declined by author.", contract.application_id]
    );
    await client.query(
      `INSERT INTO contract_status_history (contract_id, status, actor_id, note)
       VALUES ($1, 'declined', $2, $3)`,
      [contractId, req.user.id, reason]
    );
    await client.query(
      `INSERT INTO application_notifications (user_id, title, body, page, application_type, application_id)
       SELECT id, 'Contract offer declined', 'The author declined the contract offer.', 'applications', 'contract', $1
       FROM users WHERE role IN ('admin', 'superadmin')`,
      [contract.application_id]
    );
    await client.query("COMMIT");
    return res.json({ contract: { id: contract.id, status: "declined" } });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listContractsAwaitingAdminSignature = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT bc.id, bc.application_id, bc.book_id, bc.contract_type, bc.status,
            bc.agreement_text, bc.template_version, bc.author_signed_at,
            bc.author_signed_name, b.title AS book_title, u.username AS author_name,
            u.email AS author_email
     FROM book_contracts bc
     JOIN books b ON b.id = bc.book_id
     JOIN users u ON u.id = bc.author_id
     WHERE bc.status = 'author_signed'
     ORDER BY bc.author_signed_at`,
  );
  return res.json({ contracts: result.rows });
});

const listContractTemplates = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT template_key, version, template_text, is_active, created_by, created_at
     FROM contract_template_versions
     ORDER BY template_key, version DESC`
  );
  return res.json({ templates: result.rows });
});

const createContractTemplateVersion = asyncHandler(async (req, res) => {
  const templateKey = String(req.params.type || "").replace("-", "_");
  if (!["exclusive", "non_exclusive"].includes(templateKey)) badRequest("Invalid contract type");
  const templateText = typeof req.body.templateText === "string" ? req.body.templateText.trim() : "";
  if (templateText.length < 5000 || templateText.length > 100000) {
    badRequest("A complete agreement template between 5,000 and 100,000 characters is required");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`contract-template:${templateKey}`]);
    const latest = await client.query(
      "SELECT COALESCE(MAX(version), 0) AS version FROM contract_template_versions WHERE template_key = $1",
      [templateKey]
    );
    const version = Number(latest.rows[0].version) + 1;
    const result = await client.query(
      `INSERT INTO contract_template_versions (template_key, version, template_text, is_active, created_by)
       VALUES ($1, $2, $3, FALSE, $4)
       RETURNING template_key, version, is_active, created_by, created_at`,
      [templateKey, version, templateText, req.user.id]
    );
    await client.query(
      `INSERT INTO administrative_audit_log (actor_id, action, entity_type, entity_id)
       VALUES ($1, 'contract_template_version_created', 'contract_template', $2)`,
      [req.user.id, version]
    );
    await client.query("COMMIT");
    return res.status(201).json({ template: result.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const activateContractTemplateVersion = asyncHandler(async (req, res) => {
  const templateKey = String(req.params.type || "").replace("-", "_");
  const version = Number(req.params.version);
  if (!["exclusive", "non_exclusive"].includes(templateKey) ||
      !Number.isSafeInteger(version) || version < 1) {
    badRequest("A valid contract type and template version are required");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const target = await client.query(
      `SELECT version FROM contract_template_versions
       WHERE template_key = $1 AND version = $2 FOR UPDATE`,
      [templateKey, version]
    );
    if (!target.rowCount) {
      const error = new Error("Contract template version not found");
      error.status = 404;
      throw error;
    }
    await client.query(
      `UPDATE contract_template_versions SET is_active = (version = $2)
       WHERE template_key = $1`,
      [templateKey, version]
    );
    await client.query(
      `INSERT INTO administrative_audit_log (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, 'contract_template_activated', 'contract_template', $2, $3::jsonb)`,
      [req.user.id, version, JSON.stringify({ templateKey })]
    );
    await client.query("COMMIT");
    return res.json({ templateKey, version, active: true });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const getContractSettings = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT company_legal_name, registered_address, governing_jurisdiction, updated_by, updated_at
     FROM maknovels_contract_settings WHERE singleton = TRUE`
  );
  return res.json({ settings: result.rows[0] || null });
});

const updateContractSettings = asyncHandler(async (req, res) => {
  const fields = [
    ["companyLegalName", "company_legal_name", 300],
    ["registeredAddress", "registered_address", 1000],
    ["governingJurisdiction", "governing_jurisdiction", 300]
  ];
  const values = [];
  const assignments = [];
  for (const [input, column, max] of fields) {
    if (req.body[input] === undefined) continue;
    if (typeof req.body[input] !== "string" || req.body[input].trim().length > max) {
      badRequest(`${input} must be text no longer than ${max} characters`);
    }
    values.push(req.body[input].trim() || null);
    assignments.push(`${column} = $${values.length}`);
  }
  if (!assignments.length) badRequest("No company settings were provided");
  values.push(req.user.id);
  assignments.push(`updated_by = $${values.length}`, "updated_at = NOW()");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE maknovels_contract_settings SET ${assignments.join(", ")}
       WHERE singleton = TRUE
       RETURNING company_legal_name, registered_address, governing_jurisdiction, updated_by, updated_at`,
      values
    );
    await client.query(
      `INSERT INTO administrative_audit_log (actor_id, action, entity_type, details)
       VALUES ($1, 'contract_company_settings_updated', 'contract_settings', $2::jsonb)`,
      [req.user.id, JSON.stringify({
        company_legal_name: result.rows[0].company_legal_name,
        registered_address: result.rows[0].registered_address,
        governing_jurisdiction: result.rows[0].governing_jurisdiction
      })]
    );
    await client.query("COMMIT");
    return res.json({ settings: result.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listApplicationsForAdmin = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT a.id, a.book_id, a.owner_id, a.contract_type, a.status,
            a.submitted_at, a.reviewed_at, a.review_notes, a.details_encrypted,
            a.information_request, a.information_request_at,
            a.information_response, a.information_response_at, a.resubmitted_at,
            b.title AS book_title, u.username AS author_name, u.email AS author_email,
            u.public_id AS author_public_id,
            bc.id AS contract_id, bc.status AS contract_status,
            bc.contract_type AS offer_contract_type, bc.agreement_text,
            COALESCE(
              json_agg(json_build_object(
                'id', d.id, 'side', d.document_side, 'mimeType', d.mime_type
              ) ORDER BY d.document_side) FILTER (WHERE d.id IS NOT NULL),
              '[]'
            ) AS documents
     FROM contract_applications a
     JOIN books b ON b.id = a.book_id
     LEFT JOIN users u ON u.id = a.owner_id
     LEFT JOIN book_contracts bc ON bc.application_id = a.id
     LEFT JOIN contract_documents d ON d.application_id = a.id
     WHERE a.status IN ('submitted', 'pending', 'under_review', 'in_review', 'information_requested')
     GROUP BY a.id, b.title, u.username, u.email, u.public_id, bc.id
     ORDER BY a.submitted_at DESC`,
  );
  return res.json({
    applications: result.rows.map((application) => {
      const { details_encrypted: encrypted, ...publicFields } = application;
      return Object.assign(publicFields, { details: encrypted ? decryptDetails(encrypted) : null });
    })
  });
});

module.exports = {
  uploadDocument,
  getDocument,
  submitApplication,
  resubmitApplication,
  getContractFormConfig,
  listMyApplications,
  reviewApplication,
  signContract,
  countersignContract,
  listApplicationsForAdmin,
  listContractsAwaitingAdminSignature,
  listContractsAwaitingPublicationApproval,
  approveContractPublication,
  listContractTemplates,
  createContractTemplateVersion,
  activateContractTemplateVersion,
  getContractSettings,
  updateContractSettings,
  declineContractOffer,
  downloadContractPdf,
  requestBookCompletion,
  _test: {
    validatedDocumentMime,
    encryptDetails,
    decryptDetails,
    signatureBytes,
    CONTRACT_FORM_CONFIGS
  }
};
