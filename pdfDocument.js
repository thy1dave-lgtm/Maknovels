function cleanLine(value) {
  return String(value || "")
    .replace(/\r/g, "");
}

const WINDOWS_1252 = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84],
  [0x2026, 0x85], [0x2020, 0x86], [0x2021, 0x87], [0x02c6, 0x88],
  [0x2030, 0x89], [0x0160, 0x8a], [0x2039, 0x8b], [0x0152, 0x8c],
  [0x017d, 0x8e], [0x2018, 0x91], [0x2019, 0x92], [0x201c, 0x93],
  [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02dc, 0x98], [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b],
  [0x0153, 0x9c], [0x017e, 0x9e], [0x0178, 0x9f]
]);

function pdfTextHex(value) {
  const bytes = [];
  for (const character of String(value)) {
    const codePoint = character.codePointAt(0);
    if (codePoint >= 0x20 && codePoint <= 0x7e || codePoint >= 0xa0 && codePoint <= 0xff) {
      bytes.push(codePoint);
      continue;
    }
    const encoded = WINDOWS_1252.get(codePoint);
    if (encoded !== undefined) {
      bytes.push(encoded);
      continue;
    }
    throw new Error(`Contract text contains a character unsupported by the PDF font: U+${codePoint.toString(16).toUpperCase()}`);
  }
  return Buffer.from(bytes).toString("hex").toUpperCase();
}

function makeContractPdf({ agreement, bookTitle, contractType, version, authorName, authorSignedAt, adminName, adminSignedAt }) {
  const text = [
    `MAKNOVELS ${String(contractType || "").replace("_", " ").toUpperCase()} AGREEMENT`,
    `Book: ${bookTitle || "Untitled book"}`,
    `Template version: ${version || 1}`,
    "",
    ...String(agreement || "").replace(/\r/g, "").split("\n"),
    "",
    "ELECTRONIC SIGNATURE RECORD",
    `Author: ${authorName || "Not signed"}${authorSignedAt ? ` | Signed: ${authorSignedAt}` : ""}`,
    `Administrator: ${adminName || "Not signed"}${adminSignedAt ? ` | Signed: ${adminSignedAt}` : ""}`
  ];
  const wrapped = text.flatMap((line) => {
    const output = [];
    const clean = cleanLine(line);
    if (!clean) return [""];
    for (let index = 0; index < clean.length; index += 92) {
      output.push(clean.slice(index, index + 92));
    }
    return output;
  });
  const pageLines = [];
  for (let index = 0; index < wrapped.length; index += 50) {
    pageLines.push(wrapped.slice(index, index + 50));
  }
  if (!pageLines.length) pageLines.push([]);

  const objects = new Map();
  const pageIds = pageLines.map((_, index) => 4 + index * 2);
  objects.set(1, "<< /Type /Catalog /Pages 2 0 R >>");
  objects.set(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  objects.set(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");

  pageLines.forEach((lines, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const commands = ["BT", "/F1 9 Tf", "50 790 Td", "12 TL"];
    for (const line of lines) {
      commands.push(`<${pdfTextHex(line)}> Tj`, "T*");
    }
    commands.push("ET");
    const stream = commands.join("\n");
    objects.set(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    objects.set(contentId, `<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream`);
  });

  const maxId = Math.max(...objects.keys());
  let output = "%PDF-1.4\n";
  const offsets = [0];
  for (let id = 1; id <= maxId; id += 1) {
    offsets[id] = Buffer.byteLength(output, "ascii");
    output += `${id} 0 obj\n${objects.get(id)}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(output, "ascii");
  output += `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxId; id += 1) {
    output += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  output += `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(output, "ascii");
}

module.exports = { makeContractPdf };
