const express = require("express");
const multer = require("multer");
const bookController = require("./bookController");
const authMiddleware = require("./authMiddleware");
const requireAuthor = require("./requireAuthor");
const optionalAuthMiddleware = require("./optionalAuthMiddleware");

const router = express.Router();
const coverUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 }
});

router.post("/", authMiddleware, requireAuthor, bookController.createBook);
router.post("/covers", authMiddleware, requireAuthor, coverUpload.single("cover"), bookController.uploadCover);
router.get("/covers/:assetId", optionalAuthMiddleware, bookController.deliverCover);
router.get("/", bookController.listBooks);
router.get("/mine", authMiddleware, requireAuthor, bookController.listMyBooks);
router.post("/:id/view", optionalAuthMiddleware, bookController.recordBookView);
router.get("/:id/chapters", bookController.listChapters);
router.post("/:id/chapters", authMiddleware, requireAuthor, bookController.createChapter);
router.put("/:id/chapters/:chapterNumber", authMiddleware, requireAuthor, bookController.saveChapter);
router.delete("/:id/chapters/:chapterNumber", authMiddleware, requireAuthor, bookController.archiveChapter);
router.put("/:id", authMiddleware, requireAuthor, bookController.updateBook);
router.delete("/:id", authMiddleware, requireAuthor, bookController.deleteBook);
router.get("/:id", bookController.getBook);

module.exports = router;
