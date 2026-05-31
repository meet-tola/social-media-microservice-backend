const express = require("express");

const { uploadMedia } = require("../controllers/media-controller");
const { authenticateRequest } = require("../middleware/authMiddleware");
const uploadMiddleware = require("../middleware/uploadMiddleware");

const router = express.Router();

router.post(
  "/upload",
  authenticateRequest,
  uploadMiddleware,
  uploadMedia
);

module.exports = router;