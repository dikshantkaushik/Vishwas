import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

let storage;
if (isServerless) {
  // Vercel serverless filesystem is read-only; keep uploaded slip in memory
  storage = multer.memoryStorage();
} else {
  // Ensure the uploads/slips directory exists for local development
  const slipsUploadDir = path.join(__dirname, '../../uploads/slips');
  if (!fs.existsSync(slipsUploadDir)) {
    fs.mkdirSync(slipsUploadDir, { recursive: true });
  }

  // Multer disk storage configuration
  storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, slipsUploadDir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeBase = path
        .basename(file.originalname, ext)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 30);
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `slip-${safeBase}-${uniqueSuffix}${ext}`);
    },
  });
}

// File validation filter: allow only JPG, JPEG, PNG, and WEBP
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];

  if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        'Invalid file format. Only JPG, JPEG, PNG, and WEBP image files are allowed.'
      ),
      false
    );
  }
};

// 10MB file size limit
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 1,
  },
}).single('slipImage');

/**
 * Express middleware wrapper with meaningful error handling
 */
export const uploadSlipMiddleware = (req, res, next) => {
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'The uploaded file exceeds the 10MB size limit. Please upload a smaller photograph.',
        });
      }
      return res.status(400).json({
        success: false,
        message: `Upload error: ${err.message}`,
      });
    } else if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || 'Failed to process uploaded file',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No photograph provided. Please select or drag a handwritten slip image to upload.',
      });
    }

    next();
  });
};

export default uploadSlipMiddleware;
