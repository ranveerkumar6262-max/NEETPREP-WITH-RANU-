import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Please check your Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment or review your quota in Settings > Secrets.',
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message: 'Gemini API key is not configured. Please check Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: msg || 'Failed to generate AI response.',
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/ai/solve-doubt', async (req, res) => {
  try {
    const { subject, chapter, title, body } = req.body ?? {};
    const validSubjects = ['Biology', 'Physics', 'Chemistry'];
    if (
      typeof subject !== 'string' ||
      !validSubjects.includes(subject) ||
      typeof title !== 'string' ||
      title.trim().length < 3 ||
      typeof body !== 'string' ||
      body.trim().length < 3
    ) {
      res.status(400).json({ error: 'Please provide a valid subject, title, and doubt question.' });
      return;
    }

    const safeChapter = typeof chapter === 'string' ? chapter.slice(0, 100) : 'General';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'आप रानु (Ranu) हैं, NEET UG हिंदी माध्यम के विशेषज्ञ मेंटर। हमेशा सरल, स्पष्ट और NCERT-सटीक हिंदी (देवनागरी लिपि) में चरण-दर-चरण उत्तर दें। सूत्र और वैज्ञानिक प्रतीक (जैसे pO₂, Hb₄, SN1, SN2, Kp, Kc) अंग्रेज़ी अक्षरों में सटीक रखें ताकि छात्र वास्तविक NEET हिंदी प्रश्नपत्र से जुड़ सकें। इमोजी या अनावश्यक भूमिका न लिखें।',
      input: `विषय: ${subject}\nअध्याय: ${safeChapter}\nप्रश्न शीर्षक: ${title.slice(0, 160)}\nविवरण: ${body.slice(0, 2000)}`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            explanation: {
              type: 'string',
              description: 'हिंदी में चरण-दर-चरण स्पष्ट NEET समाधान (220 शब्दों से कम)।',
            },
            keyConcept: {
              type: 'string',
              description: 'हिंदी में मुख्य NCERT सिद्धांत या सूत्र (1-2 वाक्य)।',
            },
            ncertReference: {
              type: 'string',
              description: 'NCERT कक्षा व अध्याय संदर्भ हिंदी में, जैसे: कक्षा 12 जीव विज्ञान, अध्याय 6।',
            },
            followUpTip: {
              type: 'string',
              description: 'हिंदी में इस डाउट से जुड़ी एक सामान्य परीक्षा गलती या MCQ ट्रिक।',
            },
          },
          required: ['explanation', 'keyConcept', 'ncertReference', 'followUpTip'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/recommendations', async (req, res) => {
  try {
    const {
      targetScore = 660,
      dailyGoalHours = 6,
      weakChapters = [],
      subjectScores = {},
      recentAccuracy = 0,
      examDaysLeft = 180,
    } = req.body ?? {};

    const weakList = Array.isArray(weakChapters)
      ? weakChapters.slice(0, 10).map((c) => String(c).slice(0, 80))
      : [];

    const prompt = [
      `Target NEET Score: ${Number(targetScore)} / 720`,
      `Daily Study Hours: ${Number(dailyGoalHours)} hrs`,
      `Days Left to Exam: ${Number(examDaysLeft)}`,
      `Recent Accuracy: ${Number(recentAccuracy)}%`,
      `Subject Breakdown: Biology ${Number(subjectScores?.biology ?? 0)}%, Physics ${Number(subjectScores?.physics ?? 0)}%, Chemistry ${Number(subjectScores?.chemistry ?? 0)}%`,
      `Weak Chapters: ${weakList.length ? weakList.join(', ') : 'None recorded yet — suggest high-weightage starter priorities'}`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'आप रानु (Ranu) हैं, NEET UG हिंदी माध्यम के अकादमिक रणनीतिकार। छात्र के स्कोर, लक्ष्य और कमजोर अध्यायों का विश्लेषण करके शुद्ध हिंदी (देवनागरी) में ठोस व व्यावहारिक NCERT-आधारित सुझाव दें। JSON schema के enum मान (subject और actionType) बिल्कुल schema के अनुसार अंग्रेज़ी में ही रखें, जबकि summary, chapter, reason और weeklyStrategy हिंदी में लिखें।',
      input: prompt,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: {
              type: 'string',
              description: 'छात्र के लक्ष्य स्कोर से जुड़ा 2 वाक्यों का सटीक हिंदी विश्लेषण।',
            },
            priorityFocus: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  subject: { type: 'string', enum: ['Biology', 'Physics', 'Chemistry'] },
                  chapter: { type: 'string', description: 'अध्याय का नाम हिंदी में' },
                  reason: { type: 'string', description: 'कारण हिंदी में' },
                  actionType: { type: 'string', enum: ['Read Notes', 'Watch Lecture', 'Take Drill'] },
                  estimatedMinutes: { type: 'number' },
                },
                required: ['subject', 'chapter', 'reason', 'actionType', 'estimatedMinutes'],
              },
            },
            weeklyStrategy: {
              type: 'string',
              description: 'इस सप्ताह जीव, भौतिक और रसायन विज्ञान के समय विभाजन की हिंदी रणनीति।',
            },
          },
          required: ['summary', 'priorityFocus', 'weeklyStrategy'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/generate-plan', async (req, res) => {
  try {
    const {
      targetScore = 660,
      dailyGoalHours = 6,
      weakChapters = [],
      focusSubjects = ['Biology', 'Physics', 'Chemistry'],
      startDate,
      daysCount = 5,
    } = req.body ?? {};

    const safeDays = Math.min(7, Math.max(1, Number(daysCount) || 5));
    const safeStart =
      typeof startDate === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(startDate)
        ? startDate
        : new Date().toISOString().slice(0, 10);

    const weakList = Array.isArray(weakChapters)
      ? weakChapters.slice(0, 10).map((c) => String(c).slice(0, 80))
      : [];
    const subjectsList = Array.isArray(focusSubjects) && focusSubjects.length > 0
      ? focusSubjects.slice(0, 3).map((s) => String(s))
      : ['Biology', 'Physics', 'Chemistry'];

    const prompt = [
      `Create a ${safeDays}-day NEET UG study schedule starting on ${safeStart} (YYYY-MM-DD).`,
      `Produce 6 to 8 focused tasks distributed cleanly across those dates.`,
      `Target Score: ${Number(targetScore)} / 720`,
      `Daily Goal Hours: ${Number(dailyGoalHours)} hrs`,
      `Focus Subjects: ${subjectsList.join(', ')}`,
      `Weak Chapters to prioritize: ${weakList.length ? weakList.join(', ') : 'Human Physiology, Electrostatics, Organic Chemistry'}`,
      `Each durationMinutes must be between 30 and 180.`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'आप रानु (Ranu) हैं, NEET UG हिंदी माध्यम के स्टडी प्लानर। संतुलित दैनिक अध्ययन समय-सारणी बनाएं जिसमें NCERT रिवीज़न और MCQ अभ्यास शामिल हो। planSummary, title और chapter हिंदी (देवनागरी) में लिखें। JSON enum मान (subject और priority) बिल्कुल schema के अनुसार अंग्रेज़ी में ही रखें और हर scheduledDate YYYY-MM-DD फ़ॉर्मेट में दें।',
      input: prompt,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            planSummary: { type: 'string', description: 'योजना का संक्षिप्त हिंदी सारांश' },
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string', description: 'कार्य का नाम हिंदी में' },
                  subject: {
                    type: 'string',
                    enum: ['Biology', 'Physics', 'Chemistry', 'Revision', 'Mock Test'],
                  },
                  chapter: { type: 'string', description: 'अध्याय का नाम हिंदी में' },
                  scheduledDate: { type: 'string' },
                  durationMinutes: { type: 'number' },
                  priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                },
                required: ['title', 'subject', 'chapter', 'scheduledDate', 'durationMinutes', 'priority'],
              },
            },
          },
          required: ['planSummary', 'tasks'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/explain-question', async (req, res) => {
  try {
    const { question, options, correctAnswer, selectedAnswer, subject, chapter } = req.body ?? {};
    if (typeof question !== 'string' || !Array.isArray(options) || typeof correctAnswer !== 'string') {
      res.status(400).json({ error: 'Invalid question payload.' });
      return;
    }

    const prompt = [
      `Subject: ${String(subject || 'Biology')} · Chapter: ${String(chapter || 'NEET')}`,
      `Question: ${question.slice(0, 600)}`,
      `Options: ${options.slice(0, 4).map((o, i) => `${String.fromCharCode(65 + i)}) ${String(o)}`).join(' | ')}`,
      `Correct Option: ${correctAnswer}`,
      `Student Selected: ${selectedAnswer ? String(selectedAnswer) : 'Unattempted'}`,
      `Explain concisely why the correct option is right, why the student's pick is incorrect (if wrong), and give one quick memory hook.`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'आप रानु (Ranu) हैं, NEET UG हिंदी माध्यम के शिक्षक। हमेशा स्पष्ट, सटीक हिंदी में 120 शब्दों के भीतर समझाएं कि सही विकल्प क्यों सही है और गलत विकल्प में क्या गलती है। सूत्र और वैज्ञानिक प्रतीक अंग्रेज़ी अक्षरों में ही रखें।',
      input: prompt,
      generation_config: { thinking_level: 'low' },
    });

    res.json({ explanation: interaction.output_text?.trim() || '' });
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEETPREP WITH RANU server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
