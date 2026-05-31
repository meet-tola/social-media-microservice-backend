const multer = require("multer");
const logger = require("../utils/logger");

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
}).single("file");

const uploadMiddleware = (req, res, next) => {
  upload(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      logger.error("Multer error while uploading:", err);

      return res.status(400).json({
        success: false,
        message: "Multer error while uploading",
        error: err.message,
      });
    }

    if (err) {
      logger.error("Unknown error occurred while uploading:", err);

      return res.status(400).json({
        success: false,
        message: "Unknown error occurred while uploading",
        error: err.message,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    next();
  });
};

module.exports = uploadMiddleware;