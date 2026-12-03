import { Router } from 'express';
import * as aiToolsController from '../controllers/aiToolsController.ts';
import * as analyticsController from '../controllers/analyticsController.ts';
import * as authController from '../controllers/authController.ts';
import * as documentsController from '../controllers/documentsController.ts';
import * as settingsController from '../controllers/settingsController.ts';
import * as tutorController from '../controllers/tutorController.ts';
import { getDatabaseMode } from '../config/db.ts';
import { requireAuth } from '../middleware/auth.ts';
import { uploadMiddleware } from '../middleware/upload.ts';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ ok: true, database: getDatabaseMode() });
});

// Auth routes
router.post('/auth/register', authController.register);
router.post('/auth/login', authController.login);
router.post('/auth/logout', authController.logout);
router.post('/auth/forgot-password', authController.forgotPassword);
router.post('/auth/reset-password', authController.resetPassword);
router.get('/auth/me', requireAuth, authController.getMe);

// Smart Notes & Documents routes
router.get('/documents', requireAuth, documentsController.listDocuments);
router.post('/documents/sample', requireAuth, documentsController.createSampleNote);
router.post('/documents', requireAuth, uploadMiddleware.single('file'), documentsController.uploadDocument);
router.patch('/documents/:id', requireAuth, documentsController.updateDocument);
router.delete('/documents/:id', requireAuth, documentsController.deleteDocument);

// AI Tutor routes
router.get('/tutor/conversations', requireAuth, tutorController.listConversations);
router.post('/tutor/conversations', requireAuth, tutorController.createConversation);
router.get('/tutor/conversations/:id/messages', requireAuth, tutorController.getConversationMessages);
router.post('/tutor/conversations/:id/messages', requireAuth, tutorController.sendMessage);
router.delete('/tutor/conversations/:id', requireAuth, tutorController.deleteConversation);

// AI Summarizer routes
router.get('/summaries', requireAuth, aiToolsController.listSummaries);
router.post('/summaries', requireAuth, uploadMiddleware.single('file'), aiToolsController.createSummary);
router.delete('/summaries/:id', requireAuth, aiToolsController.deleteSummary);

// Quiz Generator & Grading routes
router.get('/quizzes', requireAuth, aiToolsController.listQuizzes);
router.post('/quizzes/generate', requireAuth, uploadMiddleware.single('file'), aiToolsController.createQuiz);
router.post('/quizzes/:id/submit', requireAuth, aiToolsController.submitQuiz);
router.delete('/quizzes/:id', requireAuth, aiToolsController.deleteQuiz);

// Flashcards routes
router.get('/flashcards', requireAuth, aiToolsController.listFlashcards);
router.post('/flashcards/generate', requireAuth, uploadMiddleware.single('file'), aiToolsController.generateFlashcards);
router.patch('/flashcards/:id', requireAuth, aiToolsController.updateFlashcardStatus);
router.delete('/flashcards/:id', requireAuth, aiToolsController.deleteFlashcard);

// Analytics & Study Sessions routes
router.get('/analytics/overview', requireAuth, analyticsController.getDashboardOverview);
router.post('/analytics/sessions', requireAuth, analyticsController.logManualStudySession);

// Settings & Profile routes
router.get('/settings', requireAuth, settingsController.getSettings);
router.patch('/settings/profile', requireAuth, settingsController.updateProfile);
router.patch('/settings/preferences', requireAuth, settingsController.updateSettings);
router.post('/settings/change-password', requireAuth, settingsController.changePassword);
router.delete('/settings/account', requireAuth, settingsController.deleteAccount);

export default router;
