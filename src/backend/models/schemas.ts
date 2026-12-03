import mongoose, { Schema } from 'mongoose';

export interface IUser {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  university: string;
  major: string;
  resetCodeHash?: string | null;
  resetCodeExpiresAt?: string | null;
  createdAt: string;
}

export interface IDocument {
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

export interface IConversation {
  _id: string;
  userId: string;
  title: string;
  language: 'en' | 'so';
  documentId?: string | null;
  documentTitle?: string | null;
  lastMessageAt: string;
  createdAt: string;
}

export interface IMessage {
  _id: string;
  userId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ISummary {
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

export interface IQuizQuestion {
  id: string;
  type: 'mcq' | 'tf';
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface IQuiz {
  _id: string;
  userId: string;
  title: string;
  documentId?: string | null;
  sourceLabel: string;
  difficulty: 'easy' | 'medium' | 'hard';
  timeLimitMinutes: number;
  language: 'en' | 'so';
  questions: IQuizQuestion[];
  createdAt: string;
}

export interface IQuizResult {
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

export interface IFlashcard {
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

export interface IStudySession {
  _id: string;
  userId: string;
  activityType: 'tutor' | 'notes' | 'summarizer' | 'quiz' | 'flashcards';
  durationMinutes: number;
  topic: string;
  dateStr: string;
  createdAt: string;
}

export interface IUserSettings {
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

const UserSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  university: { type: String, default: '' },
  major: { type: String, default: '' },
  resetCodeHash: { type: String, default: null },
  resetCodeExpiresAt: { type: Date, default: null },
}, { timestamps: true });

const DocumentSchema = new Schema({
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true, trim: true },
  folder: { type: String, default: 'General' },
  fileName: { type: String, required: true },
  fileType: { type: String, enum: ['pdf', 'txt', 'md', 'note'], default: 'note' },
  fileSize: { type: Number, default: 0 },
  extractedText: { type: String, default: '' },
  pageCount: { type: Number, default: 1 },
  wordCount: { type: Number, default: 0 },
}, { timestamps: true });

const ConversationSchema = new Schema({
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  language: { type: String, enum: ['en', 'so'], default: 'en' },
  documentId: { type: String, default: null },
  documentTitle: { type: String, default: null },
  lastMessageAt: { type: Date, default: Date.now },
}, { timestamps: true });

const MessageSchema = new Schema({
  userId: { type: String, required: true, index: true },
  conversationId: { type: String, required: true, index: true },
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
}, { timestamps: true });

const SummarySchema = new Schema({
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  sourceName: { type: String, required: true },
  mode: { type: String, enum: ['short', 'detailed', 'bullets'], default: 'detailed' },
  language: { type: String, enum: ['en', 'so'], default: 'en' },
  summary: { type: String, required: true },
  keyConcepts: [{ type: String }],
  definitions: [{ term: String, definition: String }],
  revisionNotes: [{ type: String }],
}, { timestamps: true });

const QuizSchema = new Schema({
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  documentId: { type: String, default: null },
  sourceLabel: { type: String, required: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  timeLimitMinutes: { type: Number, default: 10 },
  language: { type: String, enum: ['en', 'so'], default: 'en' },
  questions: [
    {
      id: String,
      type: { type: String, enum: ['mcq', 'tf'] },
      question: String,
      options: [String],
      correctAnswer: String,
      explanation: String,
    },
  ],
}, { timestamps: true });

const QuizResultSchema = new Schema({
  userId: { type: String, required: true, index: true },
  quizId: { type: String, required: true },
  quizTitle: { type: String, required: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  score: { type: Number, required: true },
  totalQuestions: { type: Number, required: true },
  percentage: { type: Number, required: true },
  durationSeconds: { type: Number, default: 0 },
  answers: [
    {
      questionId: String,
      selectedAnswer: String,
      correctAnswer: String,
      isCorrect: Boolean,
    },
  ],
  completedAt: { type: Date, default: Date.now },
});

const FlashcardSchema = new Schema({
  userId: { type: String, required: true, index: true },
  deckName: { type: String, required: true },
  documentId: { type: String, default: null },
  question: { type: String, required: true },
  answer: { type: String, required: true },
  topic: { type: String, default: 'General' },
  status: { type: String, enum: ['new', 'learning', 'mastered'], default: 'new' },
  reviewCount: { type: Number, default: 0 },
  lastReviewedAt: { type: Date, default: null },
}, { timestamps: true });

const StudySessionSchema = new Schema({
  userId: { type: String, required: true, index: true },
  activityType: {
    type: String,
    enum: ['tutor', 'notes', 'summarizer', 'quiz', 'flashcards'],
    required: true,
  },
  durationMinutes: { type: Number, required: true },
  topic: { type: String, default: 'Study Session' },
  dateStr: { type: String, required: true },
}, { timestamps: true });

const UserSettingsSchema = new Schema({
  userId: { type: String, required: true, unique: true, index: true },
  theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
  language: { type: String, enum: ['en', 'so'], default: 'en' },
  emailNotifications: { type: Boolean, default: true },
  studyReminders: { type: Boolean, default: true },
  weeklyReport: { type: Boolean, default: false },
  dailyGoalMinutes: { type: Number, default: 90 },
}, { timestamps: true });

type AnyModel = mongoose.Model<Record<string, any>>;

export const UserModel: AnyModel = (mongoose.models.User as AnyModel) || mongoose.model('User', UserSchema);
export const DocumentModel: AnyModel = (mongoose.models.Document as AnyModel) || mongoose.model('Document', DocumentSchema);
export const ConversationModel: AnyModel = (mongoose.models.Conversation as AnyModel) || mongoose.model('Conversation', ConversationSchema);
export const MessageModel: AnyModel = (mongoose.models.Message as AnyModel) || mongoose.model('Message', MessageSchema);
export const SummaryModel: AnyModel = (mongoose.models.Summary as AnyModel) || mongoose.model('Summary', SummarySchema);
export const QuizModel: AnyModel = (mongoose.models.Quiz as AnyModel) || mongoose.model('Quiz', QuizSchema);
export const QuizResultModel: AnyModel = (mongoose.models.QuizResult as AnyModel) || mongoose.model('QuizResult', QuizResultSchema);
export const FlashcardModel: AnyModel = (mongoose.models.Flashcard as AnyModel) || mongoose.model('Flashcard', FlashcardSchema);
export const StudySessionModel: AnyModel = (mongoose.models.StudySession as AnyModel) || mongoose.model('StudySession', StudySessionSchema);
export const UserSettingsModel: AnyModel = (mongoose.models.UserSettings as AnyModel) || mongoose.model('UserSettings', UserSettingsSchema);
