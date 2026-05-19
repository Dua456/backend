const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const User = require('../models/User');

// @desc    Get all quizzes for user
// @route   GET /api/quiz
const getQuizzes = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const total = await Quiz.countDocuments({ user: req.user._id });
  const quizzes = await Quiz.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('note', 'title');

  res.json({
    success: true,
    quizzes,
    page,
    pages: Math.ceil(total / limit),
    total,
  });
};

// @desc    Get single quiz with questions
// @route   GET /api/quiz/:id
const getQuiz = async (req, res) => {
  const quiz = await Quiz.findOne({ _id: req.params.id, user: req.user._id }).populate(
    'note',
    'title'
  );

  if (!quiz) {
    return res.status(404).json({ success: false, message: 'Quiz not found' });
  }

  res.json({ success: true, quiz });
};

// @desc    Submit quiz attempt
// @route   POST /api/quiz/:id/attempt
const attemptQuiz = async (req, res) => {
  const { answers, timeTaken } = req.body;

  const quiz = await Quiz.findOne({ _id: req.params.id, user: req.user._id });
  if (!quiz) {
    return res.status(404).json({ success: false, message: 'Quiz not found' });
  }

  // Calculate score
  let score = 0;
  const processedAnswers = answers.map((ans, index) => {
    const question = quiz.questions[ans.questionIndex];
    const isCorrect = question && question.correctAnswer === ans.selectedAnswer;
    if (isCorrect) score++;
    return {
      questionIndex: ans.questionIndex,
      selectedAnswer: ans.selectedAnswer,
      isCorrect,
    };
  });

  const attempt = await QuizAttempt.create({
    user: req.user._id,
    quiz: quiz._id,
    answers: processedAnswers,
    score,
    totalQuestions: quiz.questions.length,
    timeTaken,
  });

  // Update user stats
  const user = await User.findById(req.user._id);
  user.totalQuizzes += 1;

  // Recalculate average score
  const allAttempts = await QuizAttempt.find({ user: req.user._id });
  const totalScore = allAttempts.reduce((sum, a) => sum + (a.score / a.totalQuestions) * 100, 0);
  user.avgQuizScore = Math.round(totalScore / allAttempts.length);

  // Check for "Quiz Master" badge (avg score > 80%)
  if (user.avgQuizScore > 80) {
    const hasBadge = user.badges.some((b) => b.name === 'Quiz Master');
    if (!hasBadge) {
      user.badges.push({ name: 'Quiz Master', icon: 'brain', earnedAt: new Date() });
    }
  }

  await user.save();

  res.json({
    success: true,
    attempt,
    quiz: {
      questions: quiz.questions,
      title: quiz.title,
    },
  });
};

// @desc    Get attempts for a quiz
// @route   GET /api/quiz/:id/attempts
const getQuizAttempts = async (req, res) => {
  const attempts = await QuizAttempt.find({
    user: req.user._id,
    quiz: req.params.id,
  }).sort({ attemptedAt: -1 });

  res.json({ success: true, attempts });
};

module.exports = { getQuizzes, getQuiz, attemptQuiz, getQuizAttempts };
