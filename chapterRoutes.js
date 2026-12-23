const express = require("express");
const bookController = require("./bookController");
const optionalAuthMiddleware = require("./optionalAuthMiddleware");

const router = express.Router();

router.get("/chapters/:id", optionalAuthMiddleware, bookController.getChapter);

module.exports = router;
