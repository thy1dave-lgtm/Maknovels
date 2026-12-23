const express = require("express");
const adminController = require("./adminController");
const authMiddleware = require("./authMiddleware");
const requireAuthor = require("./requireAuthor");

const router = express.Router();

router.get("/", adminController.listContests);
router.get("/:contestId", adminController.getContestDetails);
router.post("/:contestId/applications",
  authMiddleware,
  requireAuthor,
  adminController.submitContestApplication
);

module.exports = router;
