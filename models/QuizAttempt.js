const mongoose = require('mongoose');

const QuizAttemptSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz' },
  answers: [
    {
      questionIndex: Number,
      selectedAnswer: String,
      isCorrect: Boolean,
    },
  ],
  score: Number,
  totalQuestions: Number,
  timeTaken: Number,
  attemptedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('QuizAttempt', QuizAttemptSchema);
