import { Response } from 'express';
import { db } from '../config/db.ts';
import { AuthRequest } from '../middleware/auth.ts';
import {
  generateFlashcardsFromText,
  generateQuizQuestions,
  generateStudySummary,
} from '../services/aiService.ts';
import { processUploadedDocument } from '../services/pdfService.ts';

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function isClientInputError(msg: string): boolean {
  return (
    msg.includes('Please select') ||
    msg.includes('No readable text') ||
    msg.includes('insufficient readable text') ||
    msg.includes('not found')
  );
}

async function resolveStudyText(params: {
  userId: string;
  documentId?: unknown;
  rawText?: unknown;
  file?: Express.Multer.File;
}): Promise<{ text: string; sourceName: string; documentId: string | null }> {
  if (params.file) {
    const processed = await processUploadedDocument(
      params.file.buffer,
      params.file.originalname,
      params.userId,
      false
    );
    if (!processed.extractedText || processed.extractedText.trim().length < 20) {
      throw new Error(
        'No readable text could be extracted from this file. If it is a scanned PDF, please upload a text-based PDF or paste the text directly.'
      );
    }
    return {
      text: processed.extractedText,
      sourceName: params.file.originalname.replace(/\.[^/.]+$/, ''),
      documentId: null,
    };
  }
  if (typeof params.documentId === 'string' && params.documentId.trim()) {
    const doc = await db.documents.findByIdAndUser(params.documentId.trim(), params.userId);
    if (!doc) {
      throw new Error('Selected document was not found.');
    }
    if (!doc.extractedText || doc.extractedText.trim().length < 20) {
      throw new Error('Selected document has insufficient readable text.');
    }
    return {
      text: doc.extractedText,
      sourceName: doc.title,
      documentId: doc._id,
    };
  }
  if (typeof params.rawText === 'string' && params.rawText.trim().length >= 30) {
    return {
      text: params.rawText.trim(),
      sourceName: 'Pasted Study Notes',
      documentId: null,
    };
  }
  throw new Error('Please select a saved document, upload a PDF/TXT file, or paste at least 30 characters of study material.');
}

// --- SUMMARIZER ---
export async function listSummaries(req: AuthRequest, res: Response): Promise<void> {
  try {
    const summaries = await db.summaries.listByUser(req.user!._id);
    res.json({ summaries });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to load summaries.' });
  }
}

export async function createSummary(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const rawMode = req.body?.mode;
    const mode: 'short' | 'detailed' | 'bullets' =
      rawMode === 'short' || rawMode === 'bullets' ? rawMode : 'detailed';
    const language: 'en' | 'so' = req.body?.language === 'so' ? 'so' : 'en';

    const resolved = await resolveStudyText({
      userId,
      documentId: req.body?.documentId,
      rawText: req.body?.text,
      file: req.file,
    });

    const aiResult = await generateStudySummary({
      text: resolved.text,
      sourceName: resolved.sourceName,
      mode,
      language,
    });

    const summary = await db.summaries.create({
      userId,
      title: aiResult.title,
      sourceName: resolved.sourceName,
      mode,
      language,
      summary: aiResult.summary,
      keyConcepts: aiResult.keyConcepts,
      definitions: aiResult.definitions,
      revisionNotes: aiResult.revisionNotes,
    });

    await db.studySessions.create({
      userId,
      activityType: 'summarizer',
      durationMinutes: 12,
      topic: aiResult.title,
      dateStr: todayStr(),
    });

    res.status(201).json({ summary });
  } catch (err) {
    const msg = (err as Error).message || 'Failed to generate summary.';
    res.status(isClientInputError(msg) ? 400 : 502).json({ error: msg });
  }
}

export async function deleteSummary(req: AuthRequest, res: Response): Promise<void> {
  try {
    const deleted = await db.summaries.deleteByIdAndUser(req.params.id, req.user!._id);
    if (!deleted) {
      res.status(404).json({ error: 'Summary not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to delete summary.' });
  }
}

// --- QUIZZES ---
export async function listQuizzes(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const [quizzes, results] = await Promise.all([
      db.quizzes.listByUser(userId),
      db.quizResults.listByUser(userId),
    ]);
    res.json({ quizzes, results });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to load quizzes.' });
  }
}

export async function createQuiz(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const difficulty: 'easy' | 'medium' | 'hard' =
      req.body?.difficulty === 'easy' || req.body?.difficulty === 'hard'
        ? req.body.difficulty
        : 'medium';
    const questionTypes: 'mcq' | 'tf' | 'mixed' =
      req.body?.questionTypes === 'mixed' || req.body?.questionTypes === 'tf'
        ? req.body.questionTypes
        : 'mcq';
    const language: 'en' | 'so' = req.body?.language === 'so' ? 'so' : 'en';
    const rawCount = Number(req.body?.count) || 5;
    const count = Math.min(20, Math.max(3, rawCount));
    const rawLimit = Number(req.body?.timeLimitMinutes) || 10;
    const timeLimitMinutes = Math.min(60, Math.max(2, rawLimit));

    const resolved = await resolveStudyText({
      userId,
      documentId: req.body?.documentId,
      rawText: req.body?.text,
      file: req.file,
    });

    const generated = await generateQuizQuestions({
      text: resolved.text,
      sourceLabel: resolved.sourceName,
      difficulty,
      count,
      questionTypes,
      language,
    });

    const quiz = await db.quizzes.create({
      userId,
      title: generated.title,
      documentId: resolved.documentId,
      sourceLabel: resolved.sourceName,
      difficulty,
      timeLimitMinutes,
      language,
      questions: generated.questions,
    });

    res.status(201).json({ quiz });
  } catch (err) {
    const msg = (err as Error).message || 'Failed to generate quiz.';
    res.status(isClientInputError(msg) ? 400 : 502).json({ error: msg });
  }
}

export async function submitQuiz(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;
    const answersMap = (req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {}) as Record<
      string,
      string
    >;
    const durationSeconds = Math.max(1, Number(req.body?.durationSeconds) || 60);

    const quiz = await db.quizzes.findByIdAndUser(id, userId);
    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }

    let score = 0;
    const gradedAnswers = quiz.questions.map((q) => {
      const selected = typeof answersMap[q.id] === 'string' ? answersMap[q.id] : '';
      const isCorrect = selected === q.correctAnswer;
      if (isCorrect) score += 1;
      return {
        questionId: q.id,
        selectedAnswer: selected,
        correctAnswer: q.correctAnswer,
        isCorrect,
      };
    });

    const totalQuestions = quiz.questions.length;
    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

    const result = await db.quizResults.create({
      userId,
      quizId: quiz._id,
      quizTitle: quiz.title,
      difficulty: quiz.difficulty,
      score,
      totalQuestions,
      percentage,
      durationSeconds,
      answers: gradedAnswers,
      completedAt: new Date().toISOString(),
    });

    await db.studySessions.create({
      userId,
      activityType: 'quiz',
      durationMinutes: Math.max(5, Math.round(durationSeconds / 60)),
      topic: quiz.title,
      dateStr: todayStr(),
    });

    res.status(201).json({ result });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to submit quiz.' });
  }
}

export async function deleteQuiz(req: AuthRequest, res: Response): Promise<void> {
  try {
    const deleted = await db.quizzes.deleteByIdAndUser(req.params.id, req.user!._id);
    if (!deleted) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to delete quiz.' });
  }
}

// --- FLASHCARDS ---
export async function listFlashcards(req: AuthRequest, res: Response): Promise<void> {
  try {
    const flashcards = await db.flashcards.listByUser(req.user!._id);
    res.json({ flashcards });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to load flashcards.' });
  }
}

export async function generateFlashcards(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const language: 'en' | 'so' = req.body?.language === 'so' ? 'so' : 'en';
    const rawCount = Number(req.body?.count) || 8;
    const count = Math.min(20, Math.max(3, rawCount));

    const resolved = await resolveStudyText({
      userId,
      documentId: req.body?.documentId,
      rawText: req.body?.text,
      file: req.file,
    });

    const deckName =
      typeof req.body?.deckName === 'string' && req.body.deckName.trim()
        ? req.body.deckName.trim().slice(0, 80)
        : resolved.sourceName;

    const generated = await generateFlashcardsFromText({
      text: resolved.text,
      deckName,
      count,
      language,
    });

    const flashcards = await db.flashcards.createMany(
      generated.map((c) => ({
        userId,
        deckName,
        documentId: resolved.documentId,
        question: c.question,
        answer: c.answer,
        topic: c.topic,
        status: 'new' as const,
        reviewCount: 0,
        lastReviewedAt: null,
      }))
    );

    await db.studySessions.create({
      userId,
      activityType: 'flashcards',
      durationMinutes: 10,
      topic: deckName,
      dateStr: todayStr(),
    });

    res.status(201).json({ flashcards });
  } catch (err) {
    const msg = (err as Error).message || 'Failed to generate flashcards.';
    res.status(isClientInputError(msg) ? 400 : 502).json({ error: msg });
  }
}

export async function updateFlashcardStatus(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;
    const status = req.body?.status;
    if (status !== 'new' && status !== 'learning' && status !== 'mastered') {
      res.status(400).json({ error: 'Invalid flashcard status.' });
      return;
    }

    const cards = await db.flashcards.listByUser(userId);
    const current = cards.find((c) => c._id === id);
    if (!current) {
      res.status(404).json({ error: 'Flashcard not found.' });
      return;
    }

    const updated = await db.flashcards.updateByIdAndUser(id, userId, {
      status,
      reviewCount: (current.reviewCount || 0) + 1,
      lastReviewedAt: new Date().toISOString(),
    });

    await db.studySessions.create({
      userId,
      activityType: 'flashcards',
      durationMinutes: 3,
      topic: current.deckName,
      dateStr: todayStr(),
    });

    res.json({ flashcard: updated });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to update flashcard.' });
  }
}

export async function deleteFlashcard(req: AuthRequest, res: Response): Promise<void> {
  try {
    const deleted = await db.flashcards.deleteByIdAndUser(req.params.id, req.user!._id);
    if (!deleted) {
      res.status(404).json({ error: 'Flashcard not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to delete flashcard.' });
  }
}
