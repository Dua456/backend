const express = require('express');
const router = express.Router();
const { getQuizzes, getQuiz, attemptQuiz, getQuizAttempts } = require('../controllers/quizController');
const { protect } = require('../middleware/authMiddleware');

router.get('/', protect, getQuizzes);
router.get('/:id', protect, getQuiz);
router.post('/:id/attempt', protect, attemptQuiz);
router.get('/:id/attempts', protect, getQuizAttempts);

module.exports = router;
