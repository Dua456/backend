const axios = require('axios');
const pdfParse = require('pdf-parse');

/**
 * Download a file from Cloudinary using Admin API download endpoint.
 * Cloudinary's CDN returns 401 for restricted accounts, so we use the
 * Admin API with basic auth which bypasses this restriction.
 *
 * @param {string} fileUrl - The Cloudinary secure_url stored in DB
 * @returns {Promise<Buffer>} - File buffer
 */
const downloadFromCloudinary = async (fileUrl) => {
  if (!fileUrl) throw new Error('No file URL provided');

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  // Extract resource_type and path from URL
  // URL formats:
  //   image: https://res.cloudinary.com/{cloud}/image/upload/v{id}/{public_id}.{ext}
  //   raw:   https://res.cloudinary.com/{cloud}/raw/upload/v{id}/{public_id}.{ext}
  const urlMatch = fileUrl.match(
    /res\.cloudinary\.com\/[^/]+\/(image|raw)\/upload\/(?:v\d+\/)?(.+)$/
  );

  let resourceType, publicId;

  if (urlMatch) {
    resourceType = urlMatch[1]; // "image" or "raw"
    publicId = urlMatch[2];     // e.g. "studybuddy/notes/xxx.pdf" (includes extension for raw)
  } else {
    // Fallback: direct download for non-Cloudinary URLs
    console.log('[Download] Not a Cloudinary URL, trying direct download');
    const response = await axios.get(fileUrl, {
      responseType: 'arraybuffer',
      timeout: 30000,
    });
    return Buffer.from(response.data);
  }

  console.log('[Download] Admin API:', { resourceType, publicId });

  // Use Cloudinary's Admin API download endpoint
  const downloadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/download`;

  const response = await axios({
    method: 'POST',
    url: downloadUrl,
    auth: {
      username: apiKey,
      password: apiSecret,
    },
    data: {
      public_id: publicId,
      resource_type: resourceType,
      type: 'upload',
    },
    responseType: 'arraybuffer',
    timeout: 30000,
  });

  const buffer = Buffer.from(response.data);
  console.log('[Download] Status:', response.status, '| Bytes:', buffer.length);

  if (buffer.length === 0) {
    throw new Error('Downloaded file is empty');
  }

  return buffer;
};

/**
 * Extract text from a file stored on Cloudinary.
 * - PDFs: parse with pdf-parse
 * - TXT/DOC: read as UTF-8 text
 * - Images: return empty string
 *
 * @param {string} fileUrl - Cloudinary secure_url
 * @param {string} fileType - "pdf", "txt", "doc", or "image"
 * @returns {Promise<string>} - Extracted text (max 50000 chars)
 */
const extractTextFromFile = async (fileUrl, fileType) => {
  if (fileType === 'image') {
    console.log('[Extract] Skipping text extraction for image');
    return '';
  }

  console.log('[Extract] Processing:', { fileType, fileUrl });

  const buffer = await downloadFromCloudinary(fileUrl);

  if (fileType === 'pdf') {
    const data = await pdfParse(buffer);
    console.log('[Extract] PDF pages:', data.numpages, '| chars:', data.text.length);
    return data.text.substring(0, 50000);
  } else {
    const text = buffer.toString('utf-8');
    console.log('[Extract] Text chars:', text.length);
    return text.substring(0, 50000);
  }
};

module.exports = { downloadFromCloudinary, extractTextFromFile };
