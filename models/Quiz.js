const mongoose = require('mongoose');

const QuizSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  note: { type: mongoose.Schema.Types.ObjectId, ref: 'Note' },
  title: { type: String },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  questions: [
    {
      question: String,
      type: { type: String, enum: ['mcq', 'truefalse'] },
      options: [String],
      correctAnswer: String,
      explanation: String,
    },
  ],
  timeLimit: { type: Number, default: 600 },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Quiz', QuizSchema);
