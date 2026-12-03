import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { PDFParse } from 'pdf-parse';
import { env } from '../config/env.ts';

export interface ProcessedFileResult {
  extractedText: string;
  pageCount: number;
  wordCount: number;
  fileType: 'pdf' | 'txt' | 'md';
  savedFileName: string;
}

export async function processUploadedDocument(
  fileBuffer: Buffer,
  originalName: string,
  userId: string,
  persistFile = true
): Promise<ProcessedFileResult> {
  const ext = path.extname(originalName).toLowerCase();
  let fileType: 'pdf' | 'txt' | 'md' = 'txt';
  if (ext === '.pdf') fileType = 'pdf';
  else if (ext === '.md') fileType = 'md';

  const safeBase = path.basename(originalName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const savedFileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase}`;

  if (persistFile) {
    // Store raw uploaded file safely confined inside uploads/<userId>/
    const safeUserDir = path.resolve(env.uploadDir, userId.replace(/[^a-zA-Z0-9_-]/g, ''));
    if (!safeUserDir.startsWith(env.uploadDir + path.sep)) {
      throw new Error('Invalid storage path.');
    }
    if (!fs.existsSync(safeUserDir)) {
      fs.mkdirSync(safeUserDir, { recursive: true });
    }
    const destPath = path.resolve(safeUserDir, savedFileName);
    if (!destPath.startsWith(safeUserDir + path.sep)) {
      throw new Error('Invalid destination path.');
    }
    fs.writeFileSync(destPath, fileBuffer);
  }

  let extractedText = '';
  let pageCount = 1;

  if (fileType === 'pdf') {
    const parser = new PDFParse({ data: fileBuffer });
    try {
      const parsed = await parser.getText();
      extractedText = (parsed.text || '')
        .replace(/\r\n/g, '\n')
        .replace(/\n*--\s*\d+\s+of\s+\d+\s*--\n*/g, '\n')
        .trim();
      pageCount = parsed.total || parsed.pages?.length || 1;
    } finally {
      await parser.destroy();
    }
  } else {
    extractedText = fileBuffer.toString('utf8').replace(/\r\n/g, '\n').trim();
    pageCount = Math.max(1, Math.ceil(extractedText.length / 2400));
  }

  const wordCount = extractedText ? extractedText.split(/\s+/).filter(Boolean).length : 0;

  return {
    extractedText,
    pageCount,
    wordCount,
    fileType,
    savedFileName,
  };
}
