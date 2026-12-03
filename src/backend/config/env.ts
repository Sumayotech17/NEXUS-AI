import crypto from 'crypto';
import path from 'path';

// In-memory runtime fallback secret when JWT_SECRET is not set via environment variables.
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export const env = {
  port: process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3000 : 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: (process.env.MONGODB_URI || '').trim().replace(/^['"]|['"]$/g, ''),
  jwtSecret: (process.env.JWT_SECRET || '').trim() || EPHEMERAL_JWT_SECRET,
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim().replace(/^['"]|['"]$/g, ''),
  dataDir: path.resolve(process.cwd(), 'data'),
  uploadDir: path.resolve(process.cwd(), 'uploads'),
};
