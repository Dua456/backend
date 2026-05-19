const User = require('../models/User');
const Note = require('../models/Note');
const Summary = require('../models/Summary');
const QuizAttempt = require('../models/QuizAttempt');
const Quiz = require('../models/Quiz');
const cloudinary = require('../config/cloudinary');

// @desc    Get user profile
// @route   GET /api/user/profile
const getProfile = async (req, res) => {
  const user = await User.findById(req.user._id).select('-password');
  res.json({ success: true, user });
};

// @desc    Update profile
// @route   PATCH /api/user/profile
const updateProfile = async (req, res) => {
  const { name, bio } = req.body;
  const user = await User.findById(req.user._id);

  if (name) user.name = name;
  if (bio !== undefined) user.bio = bio;

  await user.save();
  res.json({ success: true, user });
};

// @desc    Upload avatar
// @route   POST /api/user/avatar
const uploadAvatar = async (req, res) => {
  console.log('[Avatar] Upload request received');
  console.log('[Avatar] req.file:', req.file ? { originalname: req.file.originalname, mimetype: req.file.mimetype, size: req.file.size, hasPath: !!req.file.path } : 'NO FILE');

  if (!req.file || !req.file.path) {
    return res.status(400).json({ success: false, message: 'Please upload an image' });
  }

  try {
    const user = await User.findById(req.user._id);

    // Delete old avatar from Cloudinary if exists
    if (user.avatar && user.avatar.includes('cloudinary')) {
      try {
        const urlMatch = user.avatar.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.\w+)?$/);
        if (urlMatch) {
          await cloudinary.uploader.destroy(urlMatch[1]);
          console.log('[Avatar] Old avatar deleted:', urlMatch[1]);
        }
      } catch (err) {
        console.log('[Avatar] Old avatar delete error:', err.message);
      }
    }

    user.avatar = req.file.path;
    await user.save();

    console.log('[Avatar] Uploaded:', req.file.path);
    res.json({ success: true, avatar: user.avatar });
  } catch (err) {
    console.error('[Avatar] Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to upload avatar' });
  }
};

// @desc    Get user stats
// @route   GET /api/user/stats
const getStats = async (req, res) => {
  const user = await User.findById(req.user._id);

  res.json({
    success: true,
    stats: {
      totalUploads: user.totalUploads,
      totalQuizzes: user.totalQuizzes,
      totalSummaries: user.totalSummaries,
      avgQuizScore: user.avgQuizScore,
      badges: user.badges,
    },
  });
};

// @desc    Delete account and all data
// @route   DELETE /api/user/account
const deleteAccount = async (req, res) => {
  const userId = req.user._id;

  // Delete all notes from Cloudinary
  const notes = await Note.find({ user: userId });
  for (const note of notes) {
    if (note.publicId) {
      try {
        await cloudinary.uploader.destroy(note.publicId);
      } catch (err) {
        console.log('Cloudinary delete error:', err.message);
      }
    }
  }

  // Delete all user data
  await Note.deleteMany({ user: userId });
  await Summary.deleteMany({ user: userId });
  await Quiz.deleteMany({ user: userId });
  await QuizAttempt.deleteMany({ user: userId });
  await User.findByIdAndDelete(userId);

  res.json({ success: true, message: 'Account deleted successfully' });
};

module.exports = { getProfile, updateProfile, uploadAvatar, getStats, deleteAccount };
