const multer = require('multer');
const cloudinary = require('../config/cloudinary');
const path = require('path');

// Use memory storage - we'll upload to Cloudinary manually
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/gif',
    'image/webp',
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF, DOC, TXT, PNG, JPG, GIF, WEBP allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

/**
 * Upload buffer to Cloudinary with correct resource_type
 * Images -> resource_type: "image"
 * PDFs/Docs/TXT -> resource_type: "raw"
 */
const uploadToCloudinary = (fileBuffer, options) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    uploadStream.end(fileBuffer);
  });
};

// Middleware: after multer, upload to Cloudinary with correct resource_type
// Pass folder override: cloudinaryUpload('studybuddy/avatars')
const cloudinaryUpload = (defaultFolder = 'studybuddy/notes') => async (req, res, next) => {
  if (!req.file) return next();

  try {
    const mimetype = req.file.mimetype;
    const isImage = mimetype.startsWith('image/');

    // Determine resource_type and format
    const resourceType = isImage ? 'image' : 'raw';
    const ext = path.extname(req.file.originalname).substring(1).toLowerCase();

    const folder = req._cloudinaryFolder || defaultFolder;

    console.log('[Upload] Uploading to Cloudinary:', {
      originalname: req.file.originalname,
      mimetype,
      resourceType,
      folder,
      size: req.file.size,
    });

    const result = await uploadToCloudinary(req.file.buffer, {
      folder,
      resource_type: resourceType,
      type: 'upload',
      format: ext || undefined,
      public_id: `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    });

    console.log('[Upload] Cloudinary result:', {
      public_id: result.public_id,
      resource_type: result.resource_type,
      secure_url: result.secure_url,
      format: result.format,
      bytes: result.bytes,
    });

    // Attach Cloudinary result to req.file for the controller
    req.file.path = result.secure_url;
    req.file.filename = result.public_id;
    req.file.cloudinaryResult = result;

    next();
  } catch (err) {
    console.error('[Upload] Cloudinary error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to upload file to cloud storage.',
    });
  }
};

module.exports = upload;
module.exports.cloudinaryUpload = cloudinaryUpload;
