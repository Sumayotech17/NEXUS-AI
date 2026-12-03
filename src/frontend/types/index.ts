export interface User {
  id: string;
  name: string;
  email: string;
  university: string;
  major: string;
  createdAt: string;
}

export interface UserSettings {
  _id: string;
  userId: string;
  theme: 'dark' | 'light';
  language: 'en' | 'so';
  emailNotifications: boolean;
  studyReminders: boolean;
  weeklyReport: boolean;
  dailyGoalMinutes: number;
  updatedAt: string;
}

export interface StudyDocument {
  _id: string;
  userId: string;
  title: string;
  folder: string;
  fileName: string;
  fileType: 'pdf' | 'txt' | 'md' | 'note';
  fileSize: number;
  extractedText: string;
  pageCount: number;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  _id: string;
  userId: string;
  title: string;
  language: 'en' | 'so';
  documentId?: string | null;
  documentTitle?: string | null;
  lastMessageAt: string;
  createdAt: string;
}

export interface ChatMessage {
  _id: string;
  userId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface StudySummary {
  _id: string;
  userId: string;
  title: string;
  sourceName: string;
  mode: 'short' | 'detailed' | 'bullets';
  language: 'en' | 'so';
  summary: string;
  keyConcepts: string[];
  definitions: Array<{ term: string; definition: string }>;
  revisionNotes: string[];
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'tf';
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface Quiz {
  _id: string;
  userId: string;
  title: string;
  documentId?: string | null;
  sourceLabel: string;
  difficulty: 'easy' | 'medium' | 'hard';
  timeLimitMinutes: number;
  language: 'en' | 'so';
  questions: QuizQuestion[];
  createdAt: string;
}

export interface QuizResult {
  _id: string;
  userId: string;
  quizId: string;
  quizTitle: string;
  difficulty: 'easy' | 'medium' | 'hard';
  score: number;
  totalQuestions: number;
  percentage: number;
  durationSeconds: number;
  answers: Array<{
    questionId: string;
    selectedAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
  }>;
  completedAt: string;
}

export interface Flashcard {
  _id: string;
  userId: string;
  deckName: string;
  documentId?: string | null;
  question: string;
  answer: string;
  topic: string;
  status: 'new' | 'learning' | 'mastered';
  reviewCount: number;
  lastReviewedAt?: string | null;
  createdAt: string;
}

export interface AnalyticsOverview {
  stats: {
    totalStudyHours: number;
    totalMinutes: number;
    documentsCount: number;
    quizzesCompleted: number;
    avgQuizScore: number;
    flashcardsTotal: number;
    flashcardsMastered: number;
    conversationsCount: number;
    summariesCount: number;
    streakDays: number;
  };
  weeklyActivity: Array<{
    date: string;
    label: string;
    hours: number;
    minutes: number;
    sessions: number;
  }>;
  monthlyActivity: Array<{
    date: string;
    label: string;
    minutes: number;
    hours: number;
  }>;
  quizPerformance: Array<{
    title: string;
    score: number;
    difficulty: string;
    date: string;
  }>;
  activityBreakdown: Array<{
    name: string;
    minutes: number;
  }>;
  recentActivity: Array<{
    id: string;
    type: string;
    title: string;
    meta: string;
    timestamp: string;
  }>;
  recentDocuments: StudyDocument[];
}
