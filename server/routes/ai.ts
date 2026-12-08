import { Router } from 'express';
import { getDb, makeId, withDbLock } from '../config/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { answerCampusQuestion } from '../services/geminiService.ts';

const router = Router();

const SUGGESTED_QUESTIONS = [
  'Where is the computer lab?',
  'Is any library seat available?',
  'How can I order food?',
  'What events are happening today?',
  'How do I report a broken classroom fan?',
  'Where is the examination department?',
];

router.get('/history', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const record = db.aiChatHistories.find((h) => h.userId === req.user!.id);
  res.json({
    messages: record?.messages || [],
    suggestedQuestions: SUGGESTED_QUESTIONS,
  });
});

router.post('/chat', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const question = String(req.body?.question || '').trim();
    if (!question || question.length > 600) {
      res.status(400).json({ error: 'Please enter a campus question (1-600 characters).' });
      return;
    }

    const db = getDb();
    const reply = await answerCampusQuestion({
      question,
      userId: req.user!.id,
      userRole: req.user!.role,
      userName: req.user!.fullName,
      db,
    });

    const now = new Date().toISOString();
    const userMsg = {
      id: makeId('msg'),
      role: 'user' as const,
      content: question,
      createdAt: now,
    };
    const assistantMsg = {
      id: makeId('msg'),
      role: 'assistant' as const,
      content: reply.answer,
      suggestedLinks: reply.suggestedLinks,
      createdAt: new Date().toISOString(),
    };

    await withDbLock((store) => {
      let hist = store.aiChatHistories.find((h) => h.userId === req.user!.id);
      if (!hist) {
        hist = { id: makeId('chat'), userId: req.user!.id, messages: [], updatedAt: now };
        store.aiChatHistories.push(hist);
      }
      hist.messages.push(userMsg, assistantMsg);
      if (hist.messages.length > 60) {
        hist.messages = hist.messages.slice(-60);
      }
      hist.updatedAt = new Date().toISOString();
    });

    res.json({ userMessage: userMsg, assistantMessage: assistantMsg, aiPowered: reply.aiPowered });
  } catch (err) {
    next(err);
  }
});

router.delete('/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  await withDbLock((db) => {
    const hist = db.aiChatHistories.find((h) => h.userId === req.user!.id);
    if (hist) hist.messages = [];
  });
  res.json({ ok: true });
});

export default router;
