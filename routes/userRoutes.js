const express = require('express');
const router = express.Router();
const { getProfile, updateProfile, uploadAvatar, getStats, deleteAccount } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const { cloudinaryUpload } = require('../middleware/uploadMiddleware');

router.get('/profile', protect, getProfile);
router.patch('/profile', protect, updateProfile);
router.post('/avatar', protect, upload.single('avatar'), cloudinaryUpload('studybuddy/avatars'), uploadAvatar);
router.get('/stats', protect, getStats);
router.delete('/account', protect, deleteAccount);

module.exports = router;
