import bcrypt from 'bcryptjs';
import { Response } from 'express';
import fs from 'fs';
import path from 'path';
import { db } from '../config/db.ts';
import { env } from '../config/env.ts';
import { AuthRequest, clearSessionCookie } from '../middleware/auth.ts';

export async function getSettings(req: AuthRequest, res: Response): Promise<void> {
  try {
    const settings = await db.settings.getOrCreate(req.user!._id);
    res.json({ settings });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to load settings.' });
  }
}

export async function updateProfile(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const { name, university, major } = req.body ?? {};
    const patch: { name?: string; university?: string; major?: string } = {};

    if (typeof name === 'string' && name.trim().length >= 2) {
      patch.name = name.trim().slice(0, 80);
    }
    if (typeof university === 'string') {
      patch.university = university.trim().slice(0, 120);
    }
    if (typeof major === 'string') {
      patch.major = major.trim().slice(0, 120);
    }

    const updated = await db.users.updateById(userId, patch);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({
      user: {
        id: updated._id,
        name: updated.name,
        email: updated.email,
        university: updated.university || '',
        major: updated.major || '',
        createdAt: updated.createdAt,
      },
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to update profile.' });
  }
}

export async function updateSettings(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const patch: {
      theme?: 'dark' | 'light';
      language?: 'en' | 'so';
      emailNotifications?: boolean;
      studyReminders?: boolean;
      weeklyReport?: boolean;
      dailyGoalMinutes?: number;
    } = {};

    if (req.body?.theme === 'dark' || req.body?.theme === 'light') {
      patch.theme = req.body.theme;
    }
    if (req.body?.language === 'en' || req.body?.language === 'so') {
      patch.language = req.body.language;
    }
    if (typeof req.body?.emailNotifications === 'boolean') {
      patch.emailNotifications = req.body.emailNotifications;
    }
    if (typeof req.body?.studyReminders === 'boolean') {
      patch.studyReminders = req.body.studyReminders;
    }
    if (typeof req.body?.weeklyReport === 'boolean') {
      patch.weeklyReport = req.body.weeklyReport;
    }
    if (req.body?.dailyGoalMinutes !== undefined) {
      patch.dailyGoalMinutes = Math.min(480, Math.max(15, Number(req.body.dailyGoalMinutes) || 90));
    }

    const settings = await db.settings.update(userId, patch);
    res.json({ settings });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to update settings.' });
  }
}

export async function changePassword(req: AuthRequest, res: Response): Promise<void> {
  try {
    const user = req.user!;
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Current password and new password are required.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db.users.updateById(user._id, { passwordHash });
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to change password.' });
  }
}

export async function deleteAccount(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    await db.users.deleteById(userId);
    const safeUserDir = path.resolve(env.uploadDir, userId.replace(/[^a-zA-Z0-9_-]/g, ''));
    if (safeUserDir.startsWith(env.uploadDir + path.sep) && fs.existsSync(safeUserDir)) {
      fs.rmSync(safeUserDir, { recursive: true, force: true });
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to delete account.' });
  }
}
