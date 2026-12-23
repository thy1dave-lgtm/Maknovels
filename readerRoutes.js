const express = require("express");
const readerController = require("./readerController");
const authMiddleware = require("./authMiddleware");

const router = express.Router();

router.get("/authors/:username/followers", readerController.authorFollowerCount);
router.use(authMiddleware);
router.get("/library", readerController.listLibrary);
router.post("/library", readerController.saveLibraryBook);
router.delete("/library/:bookId", readerController.removeLibraryBook);
router.get("/progress", readerController.listProgress);
router.put("/progress/:bookId", readerController.saveProgress);
router.get("/history", readerController.listHistory);
router.delete("/history", readerController.clearHistory);
router.delete("/history/:bookId", readerController.removeBookHistory);
router.get("/bookmarks", readerController.listBookmarks);
router.post("/bookmarks", readerController.createBookmark);
router.put("/bookmarks/:bookmarkId", readerController.updateBookmark);
router.delete("/bookmarks/:bookmarkId", readerController.deleteBookmark);
router.get("/following", readerController.listFollowing);
router.post("/following/:username", readerController.followAuthor);
router.delete("/following/:username", readerController.unfollowAuthor);
router.get("/notifications", readerController.listNotifications);
router.post("/notifications/:notificationId/read", readerController.markNotificationRead);

module.exports = router;
