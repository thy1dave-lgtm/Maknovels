const express = require("express");
const multer = require("multer");
const authMiddleware = require("./authMiddleware");
const requireAuthor = require("./requireAuthor");
const contractController = require("./contractController");
const { requireAdmin, requireSuperadmin } = require("./requireAdmin");

const router = express.Router();
const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }
});

router.post(
  "/documents",
  authMiddleware,
  requireAuthor,
  documentUpload.single("document"),
  contractController.uploadDocument
);
router.post("/applications", authMiddleware, requireAuthor, contractController.submitApplication);
router.post("/applications/:id/resubmit", authMiddleware, requireAuthor, contractController.resubmitApplication);
router.get("/applications/mine", authMiddleware, requireAuthor, contractController.listMyApplications);
router.get("/form-config/:type", authMiddleware, requireAuthor, contractController.getContractFormConfig);
router.post("/applications/:id/review", authMiddleware, requireAdmin, contractController.reviewApplication);
router.get("/documents/:id", authMiddleware, contractController.getDocument);
router.get("/admin/applications", authMiddleware, requireAdmin, contractController.listApplicationsForAdmin);
router.post("/contracts/:id/sign", authMiddleware, requireAuthor, contractController.signContract);
router.get("/contracts/:id/download", authMiddleware, requireAuthor, contractController.downloadContractPdf);
router.post("/books/:bookId/complete-request", authMiddleware, requireAuthor, contractController.requestBookCompletion);
router.post("/contracts/:id/decline", authMiddleware, requireAuthor, contractController.declineContractOffer);
router.get("/admin/contracts/awaiting-signature", authMiddleware, requireSuperadmin, contractController.listContractsAwaitingAdminSignature);
router.post("/admin/contracts/:id/sign", authMiddleware, requireSuperadmin, contractController.countersignContract);
router.get("/admin/contracts/awaiting-publication", authMiddleware, requireSuperadmin, contractController.listContractsAwaitingPublicationApproval);
router.post("/admin/contracts/:id/publication-approval", authMiddleware, requireSuperadmin, contractController.approveContractPublication);
router.get("/admin/templates", authMiddleware, requireSuperadmin, contractController.listContractTemplates);
router.post("/admin/templates/:type", authMiddleware, requireSuperadmin, contractController.createContractTemplateVersion);
router.post("/admin/templates/:type/:version/activate", authMiddleware, requireSuperadmin, contractController.activateContractTemplateVersion);
router.get("/admin/settings", authMiddleware, requireSuperadmin, contractController.getContractSettings);
router.patch("/admin/settings", authMiddleware, requireSuperadmin, contractController.updateContractSettings);

module.exports = router;
