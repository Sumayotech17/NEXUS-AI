import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { connectDatabase } from './src/backend/config/db.ts';
import { env } from './src/backend/config/env.ts';
import apiRouter from './src/backend/routes/api.ts';

async function startServer() {
  await connectDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api', apiRouter);

  // Centralized error handler (including Multer file upload errors)
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ error: err.message || 'Request error.' });
  });

  if (env.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[NEXUS AI] Server listening on http://0.0.0.0:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('[NEXUS AI] Fatal startup error:', err);
  process.exit(1);
});
