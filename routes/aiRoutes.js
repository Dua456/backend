const express = require('express');
const router = express.Router();
const { summarize, generateQuizFromNote, extractText, getSummaries } = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');

router.post('/summarize', protect, summarize);
router.post('/generate-quiz', protect, generateQuizFromNote);
router.post('/extract-text', protect, extractText);
router.get('/summaries', protect, getSummaries);

module.exports = router;
