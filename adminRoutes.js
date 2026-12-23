const express = require("express");
const adminController = require("./adminController");
const authMiddleware = require("./authMiddleware");
const { requireAdmin, requireSuperadmin } = require("./requireAdmin");

const router = express.Router();

router.use(authMiddleware, requireAdmin);
router.get("/admins", adminController.listAdmins);
router.post("/admins", requireSuperadmin, adminController.addAdmin);
router.delete("/admins/:userId", requireSuperadmin, adminController.removeAdmin);
router.get("/books", adminController.listBooksForAdmin);
router.get("/users/:publicId", adminController.getUserByPublicId);
router.patch("/books/:bookId", adminController.updateBook);
router.delete("/books/:bookId", adminController.deleteBook);
router.patch("/chapters/:chapterId", adminController.updateChapterStatus);
router.get("/chat", adminController.listChat);
router.post("/chat", adminController.sendChatMessage);
router.get("/chat/:messageId/audio", adminController.getChatAudio);
router.delete("/chat/:messageId", adminController.deleteChatMessage);
router.post("/contests", requireSuperadmin, adminController.createContest);
router.get("/contests", requireSuperadmin, adminController.listAdminContests);
router.patch("/contests/:contestId", requireSuperadmin, adminController.updateContest);
router.post("/contests/:contestId/publish", requireSuperadmin, adminController.publishContest);
router.get("/contest-judiciary", adminController.listContestJudiciary);
router.post("/contest-entries/:applicationId/action", adminController.judgeContestEntry);
router.post("/contests/:contestId/winners", requireSuperadmin, adminController.declareContestWinners);
router.get("/contest-prompt-templates", requireSuperadmin, adminController.listContestPromptTemplates);
router.get("/contest-fonts", requireSuperadmin, adminController.listContestFonts);
router.get("/applications", adminController.listAdminApplications);
router.post("/applications/:applicationId/author-center-view", adminController.recordContractApplicationAuthorView);
router.post("/applications/:applicationId/books/:bookId/chapters/:chapterId/review-view", adminController.recordContractApplicationBookView);
router.post("/contest-applications/:applicationId/review", adminController.reviewContestApplication);

module.exports = router;
