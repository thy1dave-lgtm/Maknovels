const express = require("express");
const walletController = require("./walletController");
const authMiddleware = require("./authMiddleware");

const router = express.Router();

router.use(authMiddleware);
router.get("/", walletController.getWallet);
router.post("/check-in", walletController.claimDailyReward);
router.post("/chapters/:chapterId/unlock", walletController.unlockChapter);

module.exports = router;
