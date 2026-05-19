const Note = require('../models/Note');
const User = require('../models/User');
const cloudinary = require('../config/cloudinary');
const { extractTextFromFile } = require('../utils/cloudinaryHelper');

// @desc    Upload a note
// @route   POST /api/notes/upload
const uploadNote = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Please upload a file' });
  }

  const { title, description, category } = req.body;

  // Determine file type
  let fileType = 'txt';
  const mimetype = req.file.mimetype;
  if (mimetype === 'application/pdf') fileType = 'pdf';
  else if (mimetype.includes('word') || mimetype.includes('document')) fileType = 'doc';
  else if (mimetype.startsWith('image/')) fileType = 'image';

  const fileUrl = req.file.path;       // secure_url from cloudinaryUpload middleware
  const publicId = req.file.filename;   // public_id from cloudinaryUpload middleware

  console.log('[Upload] Creating note:', { title, fileType, fileUrl, publicId });

  // Extract text from file (skip for images)
  let extractedText = '';
  try {
    extractedText = await extractTextFromFile(fileUrl, fileType);
    console.log('[Upload] Extracted text length:', extractedText.length);
  } catch (err) {
    console.error('[Upload] Text extraction failed:', err.message);
    // Continue without text - user can re-extract later
  }

  const note = await Note.create({
    user: req.user._id,
    title: title || req.file.originalname,
    description: description || '',
    fileUrl,
    fileType,
    fileSize: req.file.size,
    publicId,
    category: category || 'Other',
    extractedText,
  });

  // Update user stats
  await User.findByIdAndUpdate(req.user._id, { $inc: { totalUploads: 1 } });

  // Check for "First Upload" badge
  const user = await User.findById(req.user._id);
  if (user.totalUploads === 1) {
    const hasBadge = user.badges.some((b) => b.name === 'First Upload');
    if (!hasBadge) {
      user.badges.push({ name: 'First Upload', icon: 'upload', earnedAt: new Date() });
      await user.save();
    }
  }

  res.status(201).json({ success: true, note });
};

// @desc    Get all notes for user
// @route   GET /api/notes
const getNotes = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const total = await Note.countDocuments({ user: req.user._id });
  const notes = await Note.find({ user: req.user._id })
    .sort({ uploadedAt: -1 })
    .skip(skip)
    .limit(limit);

  res.json({
    success: true,
    notes,
    page,
    pages: Math.ceil(total / limit),
    total,
  });
};

// @desc    Get single note
// @route   GET /api/notes/:id
const getNote = async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, user: req.user._id });
  if (!note) {
    return res.status(404).json({ success: false, message: 'Note not found' });
  }
  res.json({ success: true, note });
};

// @desc    View/serve note file (bypasses Cloudinary restricted access)
// @route   GET /api/notes/:id/view
const viewNoteFile = async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, user: req.user._id });
  if (!note || !note.fileUrl) {
    return res.status(404).json({ success: false, message: 'File not found' });
  }

  try {
    const { downloadFromCloudinary } = require('../utils/cloudinaryHelper');
    const buffer = await downloadFromCloudinary(note.fileUrl);

    // Set content type based on file type
    const contentTypes = {
      pdf: 'application/pdf',
      doc: 'application/msword',
      txt: 'text/plain',
      image: 'image/png',
    };
    const contentType = contentTypes[note.fileType] || 'application/octet-stream';

    res.set({
      'Content-Type': contentType,
      'Content-Length': buffer.length,
      'Content-Disposition': `inline; filename="${note.title}.${note.fileType === 'image' ? 'png' : note.fileType}"`,
    });
    res.send(buffer);
  } catch (err) {
    console.error('[ViewFile] Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load file' });
  }
};

// @desc    Delete note
// @route   DELETE /api/notes/:id
const deleteNote = async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, user: req.user._id });
  if (!note) {
    return res.status(404).json({ success: false, message: 'Note not found' });
  }

  // Delete from Cloudinary
  if (note.publicId) {
    try {
      const resourceType = note.fileType === 'image' ? 'image' : 'raw';
      await cloudinary.uploader.destroy(note.publicId, { resource_type: resourceType });
      console.log('[Delete] Cloudinary deleted:', note.publicId);
    } catch (err) {
      console.log('[Delete] Cloudinary delete error:', err.message);
    }
  }

  await Note.findByIdAndDelete(note._id);
  await User.findByIdAndUpdate(req.user._id, { $inc: { totalUploads: -1 } });

  res.json({ success: true, message: 'Note deleted' });
};

// @desc    Update note
// @route   PATCH /api/notes/:id
const updateNote = async (req, res) => {
  const { title, description, category } = req.body;
  const note = await Note.findOne({ _id: req.params.id, user: req.user._id });

  if (!note) {
    return res.status(404).json({ success: false, message: 'Note not found' });
  }

  if (title) note.title = title;
  if (description !== undefined) note.description = description;
  if (category) note.category = category;

  await note.save();
  res.json({ success: true, note });
};

module.exports = { uploadNote, getNotes, getNote, deleteNote, updateNote, viewNoteFile };
