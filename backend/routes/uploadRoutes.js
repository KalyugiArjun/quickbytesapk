import express from 'express';
import { memoryUpload, validateMemoryImage } from '../middleware/upload.js';
import { protect } from '../middleware/auth.js';
import { resolveUploadFolder, uploadBufferToCloudinary } from '../utils/cloudinary.js';

const router = express.Router();

// @desc    Upload single image to Cloudinary (authenticated, max 5MB, magic-byte checked)
// @route   POST /api/upload
// @access  Private
router.post(
  '/',
  protect,
  memoryUpload.single('image'),
  validateMemoryImage,
  async (req, res, next) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ success: false, message: 'Please upload an image file' });
      }

      const folder = resolveUploadFolder(req.body?.folder || req.query?.folder);
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
        mimeType: req.file.mimetype || 'image/jpeg',
        folder,
        filename: req.file.originalname || 'upload.jpg'
      });

      res.status(200).json({
        success: true,
        message: 'Image uploaded successfully',
        url: uploaded.url,
        publicId: uploaded.publicId,
        width: uploaded.width,
        height: uploaded.height,
        format: uploaded.format,
        bytes: uploaded.bytes
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
