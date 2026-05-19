const mongoose = require('mongoose');

const SummarySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  note: { type: mongoose.Schema.Types.ObjectId, ref: 'Note' },
  shortSummary: { type: String },
  detailedSummary: { type: String },
  keyPoints: [String],
  keywords: [String],
  generatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Summary', SummarySchema);
