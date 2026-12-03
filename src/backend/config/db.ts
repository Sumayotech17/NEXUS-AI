import crypto from 'crypto';
import fs from 'fs';
import mongoose from 'mongoose';
import path from 'path';
import { env } from './env.ts';
import {
  ConversationModel,
  DocumentModel,
  FlashcardModel,
  IConversation,
  IDocument,
  IFlashcard,
  IMessage,
  IQuiz,
  IQuizResult,
  IStudySession,
  ISummary,
  IUser,
  IUserSettings,
  MessageModel,
  QuizModel,
  QuizResultModel,
  StudySessionModel,
  SummaryModel,
  UserModel,
  UserSettingsModel,
} from '../models/schemas.ts';

interface LocalStoreData {
  users: IUser[];
  documents: IDocument[];
  conversations: IConversation[];
  messages: IMessage[];
  summaries: ISummary[];
  quizzes: IQuiz[];
  quizResults: IQuizResult[];
  flashcards: IFlashcard[];
  studySessions: IStudySession[];
  userSettings: IUserSettings[];
}

const EMPTY_STORE: LocalStoreData = {
  users: [],
  documents: [],
  conversations: [],
  messages: [],
  summaries: [],
  quizzes: [],
  quizResults: [],
  flashcards: [],
  studySessions: [],
  userSettings: [],
};

let isMongoConnected = false;
const storeFilePath = path.join(env.dataDir, 'nexus-store.json');
let localCache: LocalStoreData | null = null;

function ensureDataDir() {
  if (!fs.existsSync(env.dataDir)) {
    fs.mkdirSync(env.dataDir, { recursive: true });
  }
  if (!fs.existsSync(env.uploadDir)) {
    fs.mkdirSync(env.uploadDir, { recursive: true });
  }
}

function readLocalStore(): LocalStoreData {
  if (localCache) return localCache;
  ensureDataDir();
  if (!fs.existsSync(storeFilePath)) {
    localCache = structuredClone(EMPTY_STORE);
    fs.writeFileSync(storeFilePath, JSON.stringify(localCache, null, 2), 'utf8');
    return localCache;
  }
  try {
    const raw = fs.readFileSync(storeFilePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    localCache = {
      users: parsed.users || [],
      documents: parsed.documents || [],
      conversations: parsed.conversations || [],
      messages: parsed.messages || [],
      summaries: parsed.summaries || [],
      quizzes: parsed.quizzes || [],
      quizResults: parsed.quizResults || [],
      flashcards: parsed.flashcards || [],
      studySessions: parsed.studySessions || [],
      userSettings: parsed.userSettings || [],
    };
    return localCache;
  } catch {
    localCache = structuredClone(EMPTY_STORE);
    return localCache;
  }
}

function writeLocalStore(data: LocalStoreData) {
  ensureDataDir();
  localCache = data;
  const tmpPath = `${storeFilePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, storeFilePath);
}

function genId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function serializeDoc<T>(doc: unknown): T {
  const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
  if (plain._id) plain._id = String(plain._id);
  return plain as T;
}

export async function connectDatabase(): Promise<{ mode: 'mongodb' | 'local' }> {
  ensureDataDir();
  const hasValidMongoScheme = /^mongodb(\+srv)?:\/\//i.test(env.mongoUri);
  if (hasValidMongoScheme) {
    try {
      await mongoose.connect(env.mongoUri);
      isMongoConnected = true;
      console.log('[NEXUS AI] Connected to MongoDB via Mongoose');
      return { mode: 'mongodb' };
    } catch (err) {
      console.log(
        '[NEXUS AI] MongoDB unavailable, using disk-persisted local store:',
        (err as Error).message
      );
      isMongoConnected = false;
    }
  }
  readLocalStore();
  console.log('[NEXUS AI] Using disk-persisted local store at ./data/nexus-store.json');
  return { mode: 'local' };
}

export function getDatabaseMode(): 'mongodb' | 'local' {
  return isMongoConnected ? 'mongodb' : 'local';
}

// Repository API backing both MongoDB/Mongoose and local persistent store
export const db = {
  users: {
    async findByEmail(email: string): Promise<IUser | null> {
      const normalized = email.trim().toLowerCase();
      if (isMongoConnected) {
        const doc = await UserModel.findOne({ email: normalized }).lean();
        return doc ? serializeDoc<IUser>(doc) : null;
      }
      const store = readLocalStore();
      return store.users.find((u) => u.email.toLowerCase() === normalized) || null;
    },
    async findById(id: string): Promise<IUser | null> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return null;
        const doc = await UserModel.findById(id).lean();
        return doc ? serializeDoc<IUser>(doc) : null;
      }
      const store = readLocalStore();
      return store.users.find((u) => u._id === id) || null;
    },
    async create(input: Omit<IUser, '_id' | 'createdAt'>): Promise<IUser> {
      if (isMongoConnected) {
        const doc = await UserModel.create(input);
        return serializeDoc<IUser>(doc.toObject());
      }
      const store = readLocalStore();
      const user: IUser = {
        ...input,
        _id: genId(),
        createdAt: new Date().toISOString(),
      };
      store.users.push(user);
      writeLocalStore(store);
      return user;
    },
    async updateById(id: string, patch: Partial<IUser>): Promise<IUser | null> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return null;
        const doc = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
        return doc ? serializeDoc<IUser>(doc) : null;
      }
      const store = readLocalStore();
      const idx = store.users.findIndex((u) => u._id === id);
      if (idx === -1) return null;
      store.users[idx] = { ...store.users[idx], ...patch };
      writeLocalStore(store);
      return store.users[idx];
    },
    async deleteById(id: string): Promise<void> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return;
        await Promise.all([
          UserModel.findByIdAndDelete(id),
          DocumentModel.deleteMany({ userId: id }),
          ConversationModel.deleteMany({ userId: id }),
          MessageModel.deleteMany({ userId: id }),
          SummaryModel.deleteMany({ userId: id }),
          QuizModel.deleteMany({ userId: id }),
          QuizResultModel.deleteMany({ userId: id }),
          FlashcardModel.deleteMany({ userId: id }),
          StudySessionModel.deleteMany({ userId: id }),
          UserSettingsModel.deleteMany({ userId: id }),
        ]);
        return;
      }
      const store = readLocalStore();
      store.users = store.users.filter((u) => u._id !== id);
      store.documents = store.documents.filter((d) => d.userId !== id);
      store.conversations = store.conversations.filter((c) => c.userId !== id);
      store.messages = store.messages.filter((m) => m.userId !== id);
      store.summaries = store.summaries.filter((s) => s.userId !== id);
      store.quizzes = store.quizzes.filter((q) => q.userId !== id);
      store.quizResults = store.quizResults.filter((r) => r.userId !== id);
      store.flashcards = store.flashcards.filter((f) => f.userId !== id);
      store.studySessions = store.studySessions.filter((s) => s.userId !== id);
      store.userSettings = store.userSettings.filter((s) => s.userId !== id);
      writeLocalStore(store);
    },
  },

  settings: {
    async getOrCreate(userId: string): Promise<IUserSettings> {
      if (isMongoConnected) {
        let doc = await UserSettingsModel.findOne({ userId }).lean();
        if (!doc) {
          const created = await UserSettingsModel.create({ userId });
          doc = created.toObject();
        }
        return serializeDoc<IUserSettings>(doc);
      }
      const store = readLocalStore();
      let existing = store.userSettings.find((s) => s.userId === userId);
      if (!existing) {
        existing = {
          _id: genId(),
          userId,
          theme: 'dark',
          language: 'en',
          emailNotifications: true,
          studyReminders: true,
          weeklyReport: false,
          dailyGoalMinutes: 90,
          updatedAt: new Date().toISOString(),
        };
        store.userSettings.push(existing);
        writeLocalStore(store);
      }
      return existing;
    },
    async update(userId: string, patch: Partial<IUserSettings>): Promise<IUserSettings> {
      if (isMongoConnected) {
        const doc = await UserSettingsModel.findOneAndUpdate(
          { userId },
          { $set: patch },
          { new: true, upsert: true }
        ).lean();
        return serializeDoc<IUserSettings>(doc);
      }
      const store = readLocalStore();
      const idx = store.userSettings.findIndex((s) => s.userId === userId);
      const now = new Date().toISOString();
      if (idx === -1) {
        const created: IUserSettings = {
          _id: genId(),
          userId,
          theme: 'dark',
          language: 'en',
          emailNotifications: true,
          studyReminders: true,
          weeklyReport: false,
          dailyGoalMinutes: 90,
          ...patch,
          updatedAt: now,
        };
        store.userSettings.push(created);
        writeLocalStore(store);
        return created;
      }
      store.userSettings[idx] = { ...store.userSettings[idx], ...patch, updatedAt: now };
      writeLocalStore(store);
      return store.userSettings[idx];
    },
  },

  documents: {
    async listByUser(userId: string): Promise<IDocument[]> {
      if (isMongoConnected) {
        const docs = await DocumentModel.find({ userId }).sort({ updatedAt: -1 }).lean();
        return docs.map((d) => serializeDoc<IDocument>(d));
      }
      const store = readLocalStore();
      return store.documents
        .filter((d) => d.userId === userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    },
    async findByIdAndUser(id: string, userId: string): Promise<IDocument | null> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return null;
        const doc = await DocumentModel.findOne({ _id: id, userId }).lean();
        return doc ? serializeDoc<IDocument>(doc) : null;
      }
      const store = readLocalStore();
      return store.documents.find((d) => d._id === id && d.userId === userId) || null;
    },
    async create(input: Omit<IDocument, '_id' | 'createdAt' | 'updatedAt'>): Promise<IDocument> {
      if (isMongoConnected) {
        const doc = await DocumentModel.create(input);
        return serializeDoc<IDocument>(doc.toObject());
      }
      const store = readLocalStore();
      const now = new Date().toISOString();
      const created: IDocument = { ...input, _id: genId(), createdAt: now, updatedAt: now };
      store.documents.push(created);
      writeLocalStore(store);
      return created;
    },
    async updateByIdAndUser(id: string, userId: string, patch: Partial<IDocument>): Promise<IDocument | null> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return null;
        const doc = await DocumentModel.findOneAndUpdate(
          { _id: id, userId },
          { $set: patch },
          { new: true }
        ).lean();
        return doc ? serializeDoc<IDocument>(doc) : null;
      }
      const store = readLocalStore();
      const idx = store.documents.findIndex((d) => d._id === id && d.userId === userId);
      if (idx === -1) return null;
      store.documents[idx] = { ...store.documents[idx], ...patch, updatedAt: new Date().toISOString() };
      writeLocalStore(store);
      return store.documents[idx];
    },
    async deleteByIdAndUser(id: string, userId: string): Promise<boolean> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return false;
        const res = await DocumentModel.deleteOne({ _id: id, userId });
        return res.deletedCount > 0;
      }
      const store = readLocalStore();
      const before = store.documents.length;
      store.documents = store.documents.filter((d) => !(d._id === id && d.userId === userId));
      if (store.documents.length !== before) {
        writeLocalStore(store);
        return true;
      }
      return false;
    },
  },

  conversations: {
    async listByUser(userId: string): Promise<IConversation[]> {
      if (isMongoConnected) {
        const docs = await ConversationModel.find({ userId }).sort({ lastMessageAt: -1 }).lean();
        return docs.map((d) => serializeDoc<IConversation>(d));
      }
      const store = readLocalStore();
      return store.conversations
        .filter((c) => c.userId === userId)
        .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
    },
    async findByIdAndUser(id: string, userId: string): Promise<IConversation | null> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return null;
        const doc = await ConversationModel.findOne({ _id: id, userId }).lean();
        return doc ? serializeDoc<IConversation>(doc) : null;
      }
      const store = readLocalStore();
      return store.conversations.find((c) => c._id === id && c.userId === userId) || null;
    },
    async create(input: Omit<IConversation, '_id' | 'createdAt' | 'lastMessageAt'>): Promise<IConversation> {
      if (isMongoConnected) {
        const doc = await ConversationModel.create({ ...input, lastMessageAt: new Date() });
        return serializeDoc<IConversation>(doc.toObject());
      }
      const store = readLocalStore();
      const now = new Date().toISOString();
      const created: IConversation = { ...input, _id: genId(), lastMessageAt: now, createdAt: now };
      store.conversations.push(created);
      writeLocalStore(store);
      return created;
    },
    async updateByIdAndUser(id: string, userId: string, patch: Partial<IConversation>): Promise<IConversation | null> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return null;
        const doc = await ConversationModel.findOneAndUpdate(
          { _id: id, userId },
          { $set: patch },
          { new: true }
        ).lean();
        return doc ? serializeDoc<IConversation>(doc) : null;
      }
      const store = readLocalStore();
      const idx = store.conversations.findIndex((c) => c._id === id && c.userId === userId);
      if (idx === -1) return null;
      store.conversations[idx] = { ...store.conversations[idx], ...patch };
      writeLocalStore(store);
      return store.conversations[idx];
    },
    async deleteByIdAndUser(id: string, userId: string): Promise<boolean> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return false;
        const res = await ConversationModel.deleteOne({ _id: id, userId });
        await MessageModel.deleteMany({ conversationId: id, userId });
        return res.deletedCount > 0;
      }
      const store = readLocalStore();
      const before = store.conversations.length;
      store.conversations = store.conversations.filter((c) => !(c._id === id && c.userId === userId));
      store.messages = store.messages.filter((m) => !(m.conversationId === id && m.userId === userId));
      if (store.conversations.length !== before) {
        writeLocalStore(store);
        return true;
      }
      return false;
    },
  },

  messages: {
    async listByConversation(conversationId: string, userId: string): Promise<IMessage[]> {
      if (isMongoConnected) {
        const docs = await MessageModel.find({ conversationId, userId }).sort({ createdAt: 1 }).lean();
        return docs.map((d) => serializeDoc<IMessage>(d));
      }
      const store = readLocalStore();
      return store.messages
        .filter((m) => m.conversationId === conversationId && m.userId === userId)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    },
    async create(input: Omit<IMessage, '_id' | 'createdAt'>): Promise<IMessage> {
      if (isMongoConnected) {
        const doc = await MessageModel.create(input);
        return serializeDoc<IMessage>(doc.toObject());
      }
      const store = readLocalStore();
      const created: IMessage = { ...input, _id: genId(), createdAt: new Date().toISOString() };
      store.messages.push(created);
      writeLocalStore(store);
      return created;
    },
  },

  summaries: {
    async listByUser(userId: string): Promise<ISummary[]> {
      if (isMongoConnected) {
        const docs = await SummaryModel.find({ userId }).sort({ createdAt: -1 }).lean();
        return docs.map((d) => serializeDoc<ISummary>(d));
      }
      const store = readLocalStore();
      return store.summaries
        .filter((s) => s.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },
    async create(input: Omit<ISummary, '_id' | 'createdAt'>): Promise<ISummary> {
      if (isMongoConnected) {
        const doc = await SummaryModel.create(input);
        return serializeDoc<ISummary>(doc.toObject());
      }
      const store = readLocalStore();
      const created: ISummary = { ...input, _id: genId(), createdAt: new Date().toISOString() };
      store.summaries.push(created);
      writeLocalStore(store);
      return created;
    },
    async deleteByIdAndUser(id: string, userId: string): Promise<boolean> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return false;
        const res = await SummaryModel.deleteOne({ _id: id, userId });
        return res.deletedCount > 0;
      }
      const store = readLocalStore();
      const before = store.summaries.length;
      store.summaries = store.summaries.filter((s) => !(s._id === id && s.userId === userId));
      if (store.summaries.length !== before) {
        writeLocalStore(store);
        return true;
      }
      return false;
    },
  },

  quizzes: {
    async listByUser(userId: string): Promise<IQuiz[]> {
      if (isMongoConnected) {
        const docs = await QuizModel.find({ userId }).sort({ createdAt: -1 }).lean();
        return docs.map((d) => serializeDoc<IQuiz>(d));
      }
      const store = readLocalStore();
      return store.quizzes
        .filter((q) => q.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },
    async findByIdAndUser(id: string, userId: string): Promise<IQuiz | null> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return null;
        const doc = await QuizModel.findOne({ _id: id, userId }).lean();
        return doc ? serializeDoc<IQuiz>(doc) : null;
      }
      const store = readLocalStore();
      return store.quizzes.find((q) => q._id === id && q.userId === userId) || null;
    },
    async create(input: Omit<IQuiz, '_id' | 'createdAt'>): Promise<IQuiz> {
      if (isMongoConnected) {
        const doc = await QuizModel.create(input);
        return serializeDoc<IQuiz>(doc.toObject());
      }
      const store = readLocalStore();
      const created: IQuiz = { ...input, _id: genId(), createdAt: new Date().toISOString() };
      store.quizzes.push(created);
      writeLocalStore(store);
      return created;
    },
    async deleteByIdAndUser(id: string, userId: string): Promise<boolean> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return false;
        const res = await QuizModel.deleteOne({ _id: id, userId });
        return res.deletedCount > 0;
      }
      const store = readLocalStore();
      const before = store.quizzes.length;
      store.quizzes = store.quizzes.filter((q) => !(q._id === id && q.userId === userId));
      if (store.quizzes.length !== before) {
        writeLocalStore(store);
        return true;
      }
      return false;
    },
  },

  quizResults: {
    async listByUser(userId: string): Promise<IQuizResult[]> {
      if (isMongoConnected) {
        const docs = await QuizResultModel.find({ userId }).sort({ completedAt: -1 }).lean();
        return docs.map((d) => serializeDoc<IQuizResult>(d));
      }
      const store = readLocalStore();
      return store.quizResults
        .filter((r) => r.userId === userId)
        .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
    },
    async create(input: Omit<IQuizResult, '_id'>): Promise<IQuizResult> {
      if (isMongoConnected) {
        const doc = await QuizResultModel.create(input);
        return serializeDoc<IQuizResult>(doc.toObject());
      }
      const store = readLocalStore();
      const created: IQuizResult = { ...input, _id: genId() };
      store.quizResults.push(created);
      writeLocalStore(store);
      return created;
    },
  },

  flashcards: {
    async listByUser(userId: string): Promise<IFlashcard[]> {
      if (isMongoConnected) {
        const docs = await FlashcardModel.find({ userId }).sort({ createdAt: -1 }).lean();
        return docs.map((d) => serializeDoc<IFlashcard>(d));
      }
      const store = readLocalStore();
      return store.flashcards
        .filter((f) => f.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },
    async createMany(inputs: Array<Omit<IFlashcard, '_id' | 'createdAt'>>): Promise<IFlashcard[]> {
      if (isMongoConnected) {
        const docs = await FlashcardModel.insertMany(inputs);
        return docs.map((d) => serializeDoc<IFlashcard>(d.toObject()));
      }
      const store = readLocalStore();
      const now = new Date().toISOString();
      const created = inputs.map((input) => ({ ...input, _id: genId(), createdAt: now }));
      store.flashcards.push(...created);
      writeLocalStore(store);
      return created;
    },
    async updateByIdAndUser(id: string, userId: string, patch: Partial<IFlashcard>): Promise<IFlashcard | null> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return null;
        const doc = await FlashcardModel.findOneAndUpdate(
          { _id: id, userId },
          { $set: patch },
          { new: true }
        ).lean();
        return doc ? serializeDoc<IFlashcard>(doc) : null;
      }
      const store = readLocalStore();
      const idx = store.flashcards.findIndex((f) => f._id === id && f.userId === userId);
      if (idx === -1) return null;
      store.flashcards[idx] = { ...store.flashcards[idx], ...patch };
      writeLocalStore(store);
      return store.flashcards[idx];
    },
    async deleteByIdAndUser(id: string, userId: string): Promise<boolean> {
      if (isMongoConnected) {
        if (!mongoose.isValidObjectId(id)) return false;
        const res = await FlashcardModel.deleteOne({ _id: id, userId });
        return res.deletedCount > 0;
      }
      const store = readLocalStore();
      const before = store.flashcards.length;
      store.flashcards = store.flashcards.filter((f) => !(f._id === id && f.userId === userId));
      if (store.flashcards.length !== before) {
        writeLocalStore(store);
        return true;
      }
      return false;
    },
  },

  studySessions: {
    async listByUser(userId: string): Promise<IStudySession[]> {
      if (isMongoConnected) {
        const docs = await StudySessionModel.find({ userId }).sort({ createdAt: -1 }).lean();
        return docs.map((d) => serializeDoc<IStudySession>(d));
      }
      const store = readLocalStore();
      return store.studySessions
        .filter((s) => s.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },
    async create(input: Omit<IStudySession, '_id' | 'createdAt'>): Promise<IStudySession> {
      if (isMongoConnected) {
        const doc = await StudySessionModel.create(input);
        return serializeDoc<IStudySession>(doc.toObject());
      }
      const store = readLocalStore();
      const created: IStudySession = { ...input, _id: genId(), createdAt: new Date().toISOString() };
      store.studySessions.push(created);
      writeLocalStore(store);
      return created;
    },
  },
};
