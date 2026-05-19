const Note = require('../models/Note');
const Summary = require('../models/Summary');
const Quiz = require('../models/Quiz');
const User = require('../models/User');
const { generateSummary, generateQuiz } = require('../utils/openrouterHelper');
const { extractTextFromFile } = require('../utils/cloudinaryHelper');

// @desc    Generate summary for a note
// @route   POST /api/ai/summarize
const summarize = async (req, res) => {
  const { noteId } = req.body;
  console.log('[Summarize] Request for noteId:', noteId);

  const note = await Note.findOne({ _id: noteId, user: req.user._id });
  if (!note) {
    return res.status(404).json({ success: false, message: 'Note not found' });
  }

  console.log('[Summarize] Note:', {
    title: note.title,
    fileType: note.fileType,
    hasText: !!note.extractedText && note.extractedText.trim().length > 0,
    hasUrl: !!note.fileUrl,
  });

  // Auto-extract text if empty
  if (!note.extractedText || note.extractedText.trim() === '') {
    if (note.fileType === 'image') {
      return res.status(400).json({
        success: false,
        message: 'Text extraction is not supported for image files.',
      });
    }

    if (!note.fileUrl) {
      return res.status(400).json({
        success: false,
        message: 'No file found for this note. Please re-upload.',
      });
    }

    try {
      console.log('[Summarize] Extracting text from Cloudinary...');
      note.extractedText = await extractTextFromFile(note.fileUrl, note.fileType);
      await note.save();
      console.log('[Summarize] Text extracted:', note.extractedText.length, 'chars');
    } catch (err) {
      console.error('[Summarize] Text extraction failed:', err.message);
      return res.status(400).json({
        success: false,
        message: 'Failed to extract text from file. Please re-upload.',
      });
    }
  }

  console.log('[Summarize] Calling OpenRouter with', note.extractedText.length, 'chars');

  try {
    const summaryData = await generateSummary(note.extractedText);

    const summary = await Summary.create({
      user: req.user._id,
      note: noteId,
      shortSummary: summaryData.shortSummary,
      detailedSummary: summaryData.detailedSummary,
      keyPoints: summaryData.keyPoints,
      keywords: summaryData.keywords,
    });

    // Update note and user stats
    note.hasSummary = true;
    await note.save();

    await User.findByIdAndUpdate(req.user._id, { $inc: { totalSummaries: 1 } });

    // Check for "Summary Expert" badge (3+ summaries)
    const user = await User.findById(req.user._id);
    if (user.totalSummaries >= 3) {
      const hasBadge = user.badges.some((b) => b.name === 'Summary Expert');
      if (!hasBadge) {
        user.badges.push({ name: 'Summary Expert', icon: 'sparkle', earnedAt: new Date() });
        await user.save();
      }
    }

    console.log('[Summarize] Success');
    res.json({ success: true, summary });
  } catch (err) {
    console.error('[Summarize] AI error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate summary. Please try again.',
    });
  }
};

// @desc    Generate quiz from a note
// @route   POST /api/ai/generate-quiz
const generateQuizFromNote = async (req, res) => {
  const { noteId, difficulty, questionCount } = req.body;
  console.log('[Quiz] Request for noteId:', noteId);

  const note = await Note.findOne({ _id: noteId, user: req.user._id });
  if (!note) {
    return res.status(404).json({ success: false, message: 'Note not found' });
  }

  console.log('[Quiz] Note:', {
    title: note.title,
    fileType: note.fileType,
    hasText: !!note.extractedText && note.extractedText.trim().length > 0,
    hasUrl: !!note.fileUrl,
  });

  // Auto-extract text if empty
  if (!note.extractedText || note.extractedText.trim() === '') {
    if (note.fileType === 'image') {
      return res.status(400).json({
        success: false,
        message: 'Text extraction is not supported for image files.',
      });
    }

    if (!note.fileUrl) {
      return res.status(400).json({
        success: false,
        message: 'No file found for this note. Please re-upload.',
      });
    }

    try {
      console.log('[Quiz] Extracting text from Cloudinary...');
      note.extractedText = await extractTextFromFile(note.fileUrl, note.fileType);
      await note.save();
      console.log('[Quiz] Text extracted:', note.extractedText.length, 'chars');
    } catch (err) {
      console.error('[Quiz] Text extraction failed:', err.message);
      return res.status(400).json({
        success: false,
        message: 'Failed to extract text from file. Please re-upload.',
      });
    }
  }

  console.log('[Quiz] Calling OpenRouter with', note.extractedText.length, 'chars');

  try {
    const quizData = await generateQuiz(
      note.extractedText,
      difficulty || 'medium',
      questionCount || 10
    );

    const quiz = await Quiz.create({
      user: req.user._id,
      note: noteId,
      title: `Quiz: ${note.title}`,
      difficulty: difficulty || 'medium',
      questions: quizData.questions,
      timeLimit: (questionCount || 10) * 60,
    });

    // Update note
    note.hasQuiz = true;
    await note.save();

    console.log('[Quiz] Success:', quizData.questions.length, 'questions');
    res.json({ success: true, quiz });
  } catch (err) {
    console.error('[Quiz] AI error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate quiz. Please try again.',
    });
  }
};

// @desc    Re-extract text from note file
// @route   POST /api/ai/extract-text
const extractText = async (req, res) => {
  const { noteId } = req.body;

  const note = await Note.findOne({ _id: noteId, user: req.user._id });
  if (!note) {
    return res.status(404).json({ success: false, message: 'Note not found' });
  }

  if (note.fileType === 'image') {
    return res.status(400).json({ success: false, message: 'Text extraction not supported for images' });
  }

  try {
    console.log('[ExtractText] Extracting for note:', noteId);
    const text = await extractTextFromFile(note.fileUrl, note.fileType);
    note.extractedText = text;
    await note.save();

    console.log('[ExtractText] Success:', text.length, 'chars');
    res.json({ success: true, extractedText: text, message: 'Text extracted successfully' });
  } catch (err) {
    console.error('[ExtractText] Failed:', err.message);
    return res.status(400).json({
      success: false,
      message: 'Failed to extract text. Please re-upload the file.',
    });
  }
};

// @desc    Get all summaries for user
// @route   GET /api/ai/summaries
const getSummaries = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const skip = (page - 1) * limit;

  const total = await Summary.countDocuments({ user: req.user._id });
  const summaries = await Summary.find({ user: req.user._id })
    .populate('note', 'title fileType')
    .sort({ generatedAt: -1 })
    .skip(skip)
    .limit(limit);

  res.json({
    success: true,
    summaries,
    page,
    pages: Math.ceil(total / limit),
    total,
  });
};

module.exports = { summarize, generateQuizFromNote, extractText, getSummaries };
