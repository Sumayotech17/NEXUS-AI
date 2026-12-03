import { Response } from 'express';
import { db } from '../config/db.ts';
import { AuthRequest } from '../middleware/auth.ts';
import { generateTutorReply } from '../services/aiService.ts';

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function listConversations(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const conversations = await db.conversations.listByUser(userId);
    res.json({ conversations });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to load conversations.' });
  }
}

export async function createConversation(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 100)
        : 'New Study Session';
    const language: 'en' | 'so' = req.body?.language === 'so' ? 'so' : 'en';
    const documentId = typeof req.body?.documentId === 'string' && req.body.documentId ? req.body.documentId : null;

    let documentTitle: string | null = null;
    if (documentId) {
      const doc = await db.documents.findByIdAndUser(documentId, userId);
      if (doc) documentTitle = doc.title;
    }

    const conversation = await db.conversations.create({
      userId,
      title,
      language,
      documentId,
      documentTitle,
    });
    res.status(201).json({ conversation });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to create conversation.' });
  }
}

export async function getConversationMessages(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;
    const conv = await db.conversations.findByIdAndUser(id, userId);
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const messages = await db.messages.listByConversation(id, userId);
    res.json({ conversation: conv, messages });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to load messages.' });
  }
}

export async function sendMessage(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const language: 'en' | 'so' = req.body?.language === 'so' ? 'so' : 'en';
    const requestedDocId = typeof req.body?.documentId === 'string' ? req.body.documentId : undefined;

    if (!content) {
      res.status(400).json({ error: 'Message content cannot be empty.' });
      return;
    }

    const conv = await db.conversations.findByIdAndUser(id, userId);
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    const activeDocId = requestedDocId !== undefined ? requestedDocId || null : conv.documentId || null;
    let docTitle = conv.documentTitle || null;
    let docText: string | null = null;
    if (activeDocId) {
      const doc = await db.documents.findByIdAndUser(activeDocId, userId);
      if (doc) {
        docTitle = doc.title;
        docText = doc.extractedText;
      }
    }

    const existingMessages = await db.messages.listByConversation(id, userId);
    const userMsg = await db.messages.create({
      userId,
      conversationId: id,
      role: 'user',
      content,
    });

    const assistantText = await generateTutorReply({
      history: existingMessages,
      message: content,
      language,
      documentTitle: docTitle,
      documentText: docText,
    });

    const assistantMsg = await db.messages.create({
      userId,
      conversationId: id,
      role: 'assistant',
      content: assistantText,
    });

    const nextTitle =
      conv.title === 'New Study Session'
        ? content.slice(0, 52) + (content.length > 52 ? '...' : '')
        : conv.title;

    const updatedConv = await db.conversations.updateByIdAndUser(id, userId, {
      title: nextTitle,
      language,
      documentId: activeDocId,
      documentTitle: docTitle,
      lastMessageAt: new Date().toISOString(),
    });

    await db.studySessions.create({
      userId,
      activityType: 'tutor',
      durationMinutes: 8,
      topic: nextTitle,
      dateStr: todayStr(),
    });

    res.json({
      conversation: updatedConv,
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    });
  } catch (err) {
    res.status(502).json({ error: (err as Error).message || 'AI Tutor failed to respond.' });
  }
}

export async function deleteConversation(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;
    const deleted = await db.conversations.deleteByIdAndUser(id, userId);
    if (!deleted) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to delete conversation.' });
  }
}
