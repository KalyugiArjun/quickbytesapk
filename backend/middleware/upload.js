import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

// Ensure uploads folder exists
const uploadsDir = path.resolve('uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif'
]);

/**
 * Verifies image file content by inspecting magic bytes (header signature).
 */
export const hasValidImageMagicBytes = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }

  // GIF: GIF87a or GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return true;
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return true;
  }

  return false;
};

// Storage engine configuration with cryptographically random server-side filenames
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.jpg';
    const randomName = crypto.randomBytes(16).toString('hex');
    cb(null, `qb-${Date.now()}-${randomName}${safeExt}`);
  }
});

// File filter (accept images only)
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = String(file.mimetype || '').toLowerCase();

  if (ALLOWED_MIME_TYPES.has(mime) && ALLOWED_EXTENSIONS.has(ext)) {
    return cb(null, true);
  }
  const err = new Error('Only image files (.jpg, .jpeg, .png, .webp, .gif) are supported!');
  err.statusCode = 400;
  return cb(err, false);
};

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter
});

/**
 * In-memory multer instance for direct Cloudinary uploads (avoids ephemeral disk writes).
 */
export const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter
});

/**
 * Validates image magic bytes on an in-memory multer file buffer.
 */
export const validateMemoryImage = (req, res, next) => {
  if (!req.file) return next();
  if (!req.file.buffer || !hasValidImageMagicBytes(req.file.buffer)) {
    return res.status(400).json({
      success: false,
      message: 'Uploaded file is not a valid image (invalid file signature).'
    });
  }
  return next();
};

/**
 * Optional single banner image parser ONLY for multipart/form-data vendor registration.
 * Leaves standard application/json register requests untouched.
 */
export const optionalVendorRegisterImage = (req, res, next) => {
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (!ct.startsWith('multipart/form-data')) return next();
  return memoryUpload.single('bannerImage')(req, res, (err) => {
    if (err) {
      return res.status(err.statusCode || 400).json({
        success: false,
        message: err.message || 'Invalid image upload.'
      });
    }
    return validateMemoryImage(req, res, next);
  });
};

/**
 * Post-upload middleware verifying actual file magic bytes on disk.
 * Deletes spoofed/executable files immediately if signature check fails.
 */
export const validateUploadedImage = async (req, res, next) => {
  if (!req.file || !req.file.path) return next();

  try {
    const handle = await fs.promises.open(req.file.path, 'r');
    const buffer = Buffer.alloc(16);
    await handle.read(buffer, 0, 16, 0);
    await handle.close();

    if (!hasValidImageMagicBytes(buffer)) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(400).json({
        success: false,
        message: 'Uploaded file is not a valid image (invalid file signature).'
      });
    }

    return next();
  } catch (err) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    return next(err);
  }
};

export default upload;
