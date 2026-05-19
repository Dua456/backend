const mongoose = require('mongoose');

const NoteSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  description: { type: String },
  fileUrl: { type: String, required: true },
  fileType: { type: String, enum: ['pdf', 'doc', 'txt', 'image'] },
  fileSize: { type: Number },
  publicId: { type: String },
  category: {
    type: String,
    enum: ['Science', 'Math', 'History', 'Language', 'Other'],
    default: 'Other',
  },
  extractedText: { type: String },
  hasSummary: { type: Boolean, default: false },
  hasQuiz: { type: Boolean, default: false },
  uploadedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Note', NoteSchema);
