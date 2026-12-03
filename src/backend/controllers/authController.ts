import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Request, Response } from 'express';
import { db } from '../config/db.ts';
import {
  AuthRequest,
  clearSessionCookie,
  setSessionCookie,
  signAuthToken,
} from '../middleware/auth.ts';

function sanitizeUser(user: {
  _id: string;
  name: string;
  email: string;
  university: string;
  major: string;
  createdAt: string;
}) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    university: user.university || '',
    major: user.major || '',
    createdAt: user.createdAt,
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { name, email, password, university, major } = req.body ?? {};
    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Name, email, and password are required.' });
      return;
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 80) {
      res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const existing = await db.users.findByEmail(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.users.create({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      university: typeof university === 'string' ? university.trim().slice(0, 120) : '',
      major: typeof major === 'string' ? major.trim().slice(0, 120) : '',
    });

    const settings = await db.settings.getOrCreate(user._id);
    const token = signAuthToken(user._id, user.email);
    setSessionCookie(req, res, token);

    res.status(201).json({
      token,
      user: sanitizeUser(user),
      settings,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Registration failed.' });
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await db.users.findByEmail(cleanEmail);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const settings = await db.settings.getOrCreate(user._id);
    const token = signAuthToken(user._id, user.email);
    setSessionCookie(req, res, token);

    res.json({
      token,
      user: sanitizeUser(user),
      settings,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Login failed.' });
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  clearSessionCookie(req, res);
  res.json({ ok: true });
}

export async function getMe(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  const settings = await db.settings.getOrCreate(req.user._id);
  const token = signAuthToken(req.user._id, req.user.email);
  res.json({
    token,
    user: sanitizeUser(req.user),
    settings,
  });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  try {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await db.users.findByEmail(cleanEmail);
    if (user) {
      const code = crypto.randomInt(100000, 999999).toString();
      const resetCodeHash = crypto.createHash('sha256').update(code).digest('hex');
      const resetCodeExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      await db.users.updateById(user._id, { resetCodeHash, resetCodeExpiresAt });
      console.log(`[NEXUS AI] Password reset requested for ${cleanEmail} (expires in 15m).`);
    }

    res.json({
      message:
        'If an account exists for that email, a 6-digit recovery code has been issued and expires in 15 minutes.',
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Unable to process reset request.' });
  }
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  try {
    const { email, code, newPassword } = req.body ?? {};
    if (typeof email !== 'string' || typeof code !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Email, recovery code, and new password are required.' });
      return;
    }

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const user = await db.users.findByEmail(email.trim().toLowerCase());
    if (!user || !user.resetCodeHash || !user.resetCodeExpiresAt) {
      res.status(400).json({ error: 'Invalid or expired recovery code.' });
      return;
    }

    if (new Date(user.resetCodeExpiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'Recovery code has expired. Please request a new one.' });
      return;
    }

    const providedHash = crypto.createHash('sha256').update(code.trim()).digest('hex');
    if (providedHash !== user.resetCodeHash) {
      res.status(400).json({ error: 'Invalid or expired recovery code.' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db.users.updateById(user._id, {
      passwordHash,
      resetCodeHash: null,
      resetCodeExpiresAt: null,
    });

    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Unable to reset password.' });
  }
}
