import { Response } from 'express';
import { db } from '../config/db.ts';
import { AuthRequest } from '../middleware/auth.ts';

function getLastNDays(n: number): string[] {
  const days: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

function formatDayShort(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  return d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
}

function formatMonthDay(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function calculateStreak(sessionDates: Set<string>): number {
  let streak = 0;
  const cursor = new Date();
  const today = cursor.toISOString().slice(0, 10);
  // Allow streak to continue if studied today or yesterday
  if (!sessionDates.has(today)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (sessionDates.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export async function getDashboardOverview(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const [documents, quizResults, flashcards, sessions, conversations, summaries] = await Promise.all([
      db.documents.listByUser(userId),
      db.quizResults.listByUser(userId),
      db.flashcards.listByUser(userId),
      db.studySessions.listByUser(userId),
      db.conversations.listByUser(userId),
      db.summaries.listByUser(userId),
    ]);

    const totalMinutes = sessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    const totalStudyHours = Number((totalMinutes / 60).toFixed(1));
    const quizzesCompleted = quizResults.length;
    const avgQuizScore =
      quizzesCompleted > 0
        ? Math.round(quizResults.reduce((acc, r) => acc + r.percentage, 0) / quizzesCompleted)
        : 0;

    const masteredCards = flashcards.filter((f) => f.status === 'mastered').length;
    const sessionDates = new Set(sessions.map((s) => s.dateStr));
    const streakDays = calculateStreak(sessionDates);

    const last7 = getLastNDays(7);
    const weeklyActivity = last7.map((dateStr) => {
      const daySessions = sessions.filter((s) => s.dateStr === dateStr);
      const minutes = daySessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
      return {
        date: dateStr,
        label: formatDayShort(dateStr),
        hours: Number((minutes / 60).toFixed(2)),
        minutes,
        sessions: daySessions.length,
      };
    });

    const last30 = getLastNDays(30);
    const monthlyActivity = last30.map((dateStr) => {
      const daySessions = sessions.filter((s) => s.dateStr === dateStr);
      const minutes = daySessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
      return {
        date: dateStr,
        label: formatMonthDay(dateStr),
        minutes,
        hours: Number((minutes / 60).toFixed(2)),
      };
    });

    const quizPerformance = [...quizResults]
      .reverse()
      .slice(-10)
      .map((r) => ({
        title: r.quizTitle.length > 20 ? `${r.quizTitle.slice(0, 20)}...` : r.quizTitle,
        score: r.percentage,
        difficulty: r.difficulty,
        date: new Date(r.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      }));

    const activityBreakdown = [
      { name: 'AI Tutor', minutes: sessions.filter((s) => s.activityType === 'tutor').reduce((a, b) => a + b.durationMinutes, 0) },
      { name: 'Smart Notes', minutes: sessions.filter((s) => s.activityType === 'notes').reduce((a, b) => a + b.durationMinutes, 0) },
      { name: 'Summarizer', minutes: sessions.filter((s) => s.activityType === 'summarizer').reduce((a, b) => a + b.durationMinutes, 0) },
      { name: 'Quizzes', minutes: sessions.filter((s) => s.activityType === 'quiz').reduce((a, b) => a + b.durationMinutes, 0) },
      { name: 'Flashcards', minutes: sessions.filter((s) => s.activityType === 'flashcards').reduce((a, b) => a + b.durationMinutes, 0) },
    ];

    const recentActivity = [
      ...sessions.slice(0, 8).map((s) => ({
        id: s._id,
        type: s.activityType,
        title: s.topic,
        meta: `${s.durationMinutes} min`,
        timestamp: s.createdAt,
      })),
    ];

    res.json({
      stats: {
        totalStudyHours,
        totalMinutes,
        documentsCount: documents.length,
        quizzesCompleted,
        avgQuizScore,
        flashcardsTotal: flashcards.length,
        flashcardsMastered: masteredCards,
        conversationsCount: conversations.length,
        summariesCount: summaries.length,
        streakDays,
      },
      weeklyActivity,
      monthlyActivity,
      quizPerformance,
      activityBreakdown,
      recentActivity,
      recentDocuments: documents.slice(0, 5),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to load analytics.' });
  }
}

export async function logManualStudySession(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const validTypes = new Set(['tutor', 'notes', 'summarizer', 'quiz', 'flashcards']);
    const activityType = validTypes.has(req.body?.activityType) ? req.body.activityType : 'notes';
    const durationMinutes = Math.min(480, Math.max(5, Number(req.body?.durationMinutes) || 30));
    const topic =
      typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim().slice(0, 100)
        : 'Focused Study Block';

    const session = await db.studySessions.create({
      userId,
      activityType,
      durationMinutes,
      topic,
      dateStr: new Date().toISOString().slice(0, 10),
    });

    res.status(201).json({ session });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to log study session.' });
  }
}
