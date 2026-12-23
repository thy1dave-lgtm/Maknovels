const express = require("express");
const authController = require("./authController");
const authMiddleware = require("./authMiddleware");

const router = express.Router();

router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/me", authMiddleware, authController.me);
router.post("/verify-email", authController.verifyEmail);
router.post("/dev-verification-token", authController.requestDevelopmentVerification);

module.exports = router;
