const openrouter = require('../config/openrouter');

// Models to try in order (cheap primary, free fallbacks)
const MODELS = [
  'google/gemini-2.0-flash-001',
  'deepseek/deepseek-v4-flash:free',
  
];

// Truncate text to fit token limits
const truncateText = (text, maxChars = 30000) => {
  if (text.length <= maxChars) return text;
  return text.substring(0, maxChars);
};

// Strip markdown code blocks from response
const cleanJsonResponse = (text) => {
  let cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/gi, '');
  cleaned = cleaned.trim();
  return cleaned;
};

// Call OpenRouter API with fallback models
const callOpenRouter = async (prompt) => {
  for (const model of MODELS) {
    try {
      console.log('[OpenRouter] Trying model:', model);
      const completion = await openrouter.chat.completions.create({
        model,
        messages: [{ role: 'user', content: prompt }],
      });
      console.log('[OpenRouter] Success with:', model);
      return completion.choices[0].message.content;
    } catch (err) {
      console.log('[OpenRouter] Failed:', model, '|', err.status, err.message?.substring(0, 80));
      if (model === MODELS[MODELS.length - 1]) {
        throw err; // Last model also failed
      }
    }
  }
};

// Generate Summary from notes
const generateSummary = async (noteText) => {
  const truncatedText = truncateText(noteText);

  const prompt = `You are an expert academic summarizer. Given the following study notes, provide a JSON response with this exact structure:
{
  "shortSummary": "2-3 sentence overview",
  "detailedSummary": "comprehensive paragraph summary",
  "keyPoints": ["point 1", "point 2", "point 3", "point 4", "point 5"],
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"]
}
Only return valid JSON, no markdown. Notes: ${truncatedText}`;

  try {
    const response = await callOpenRouter(prompt);
    const cleaned = cleanJsonResponse(response);
    return JSON.parse(cleaned);
  } catch (error) {
    // Retry once
    const response = await callOpenRouter(prompt);
    const cleaned = cleanJsonResponse(response);
    return JSON.parse(cleaned);
  }
};

// Generate Quiz from notes
const generateQuiz = async (noteText, difficulty = 'medium', questionCount = 10) => {
  const truncatedText = truncateText(noteText);

  const prompt = `You are an expert quiz creator. Create ${questionCount} questions from these study notes at ${difficulty} difficulty. Return ONLY valid JSON:
{
  "questions": [
    {
      "question": "Question text?",
      "type": "mcq",
      "options": ["A) option1", "B) option2", "C) option3", "D) option4"],
      "correctAnswer": "A) option1",
      "explanation": "Why this is correct"
    },
    {
      "question": "True or False: statement",
      "type": "truefalse",
      "options": ["True", "False"],
      "correctAnswer": "True",
      "explanation": "Explanation"
    }
  ]
}
Mix MCQ and True/False questions. Notes: ${truncatedText}`;

  try {
    const response = await callOpenRouter(prompt);
    const cleaned = cleanJsonResponse(response);
    return JSON.parse(cleaned);
  } catch (error) {
    // Retry once
    const response = await callOpenRouter(prompt);
    const cleaned = cleanJsonResponse(response);
    return JSON.parse(cleaned);
  }
};

module.exports = { generateSummary, generateQuiz, truncateText, cleanJsonResponse };
