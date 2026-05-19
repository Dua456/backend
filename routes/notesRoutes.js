const express = require('express');
const router = express.Router();
const { uploadNote, getNotes, getNote, deleteNote, updateNote, viewNoteFile } = require('../controllers/notesController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const { cloudinaryUpload } = require('../middleware/uploadMiddleware');

router.post('/upload', protect, upload.single('file'), cloudinaryUpload(), uploadNote);
router.get('/', protect, getNotes);
router.get('/:id/view', protect, viewNoteFile);
router.get('/:id', protect, getNote);
router.delete('/:id', protect, deleteNote);
router.patch('/:id', protect, updateNote);

module.exports = router;
