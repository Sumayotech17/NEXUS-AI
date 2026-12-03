import { Response } from 'express';
import { db } from '../config/db.ts';
import { AuthRequest } from '../middleware/auth.ts';
import { processUploadedDocument } from '../services/pdfService.ts';

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function listDocuments(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const docs = await db.documents.listByUser(userId);
    res.json({ documents: docs });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to load documents.' });
  }
}

export async function uploadDocument(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const file = req.file;
    const folder = typeof req.body?.folder === 'string' && req.body.folder.trim()
      ? req.body.folder.trim().slice(0, 60)
      : 'General';
    const customTitle = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';

    if (file) {
      const processed = await processUploadedDocument(file.buffer, file.originalname, userId);
      if (!processed.extractedText) {
        res.status(400).json({ error: 'Could not extract readable text from this file.' });
        return;
      }
      const title = customTitle || file.originalname.replace(/\.[^/.]+$/, '');
      const doc = await db.documents.create({
        userId,
        title,
        folder,
        fileName: processed.savedFileName,
        fileType: processed.fileType,
        fileSize: file.size,
        extractedText: processed.extractedText,
        pageCount: processed.pageCount,
        wordCount: processed.wordCount,
      });

      await db.studySessions.create({
        userId,
        activityType: 'notes',
        durationMinutes: 10,
        topic: title,
        dateStr: todayStr(),
      });

      res.status(201).json({ document: doc });
      return;
    }

    // Also support creating a typed note directly
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!customTitle || !content) {
      res.status(400).json({ error: 'Please upload a PDF/TXT/MD file or provide a note title and content.' });
      return;
    }

    const wordCount = content.split(/\s+/).filter(Boolean).length;
    const doc = await db.documents.create({
      userId,
      title: customTitle,
      folder,
      fileName: `${customTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`,
      fileType: 'note',
      fileSize: Buffer.byteLength(content, 'utf8'),
      extractedText: content,
      pageCount: Math.max(1, Math.ceil(content.length / 2400)),
      wordCount,
    });

    await db.studySessions.create({
      userId,
      activityType: 'notes',
      durationMinutes: 10,
      topic: customTitle,
      dateStr: todayStr(),
    });

    res.status(201).json({ document: doc });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Document upload failed.' });
  }
}

export async function createSampleNote(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const sampleContent = `Cellular Respiration & ATP Synthesis — Lecture 04

1. Overview of Cellular Energy
Cellular respiration is the set of metabolic reactions and processes that take place in the cells of organisms to convert biochemical energy from nutrients into adenosine triphosphate (ATP), and then release waste products. The overall reaction for aerobic glucose catabolism is:
C6H12O6 + 6 O2 -> 6 CO2 + 6 H2O + Energy (~30-32 ATP).

2. Glycolysis (Cytosol)
Glycolysis breaks down one 6-carbon glucose molecule into two 3-carbon pyruvate molecules. It consists of an energy-investment phase (consuming 2 ATP) and an energy-payoff phase (producing 4 ATP via substrate-level phosphorylation and 2 NADH). Net yield per glucose: 2 ATP, 2 NADH, and 2 Pyruvate. Oxygen is not required.

3. Pyruvate Oxidation & Citric Acid Cycle (Mitochondrial Matrix)
Pyruvate enters the mitochondrion and is oxidized by the pyruvate dehydrogenase complex to Acetyl-CoA, releasing CO2 and generating NADH. Acetyl-CoA enters the Citric Acid Cycle (Krebs Cycle), oxidizing two carbons completely to CO2 while yielding 3 NADH, 1 FADH2, and 1 GTP/ATP per Acetyl-CoA turn (doubled per glucose).

4. Oxidative Phosphorylation (Inner Mitochondrial Membrane)
High-energy electrons from NADH and FADH2 pass through Protein Complexes I–IV of the Electron Transport Chain (ETC). Oxygen serves as the final electron acceptor, combining with protons to form water. Proton pumping builds an electrochemical H+ gradient across the inner membrane (proton-motive force), which drives ATP Synthase (chemiosmosis) to synthesize the majority of cellular ATP (~26–28 ATP).`;

    const doc = await db.documents.create({
      userId,
      title: 'Cellular Respiration & ATP Synthesis',
      folder: 'Biology 201',
      fileName: 'cellular-respiration-lecture-04.md',
      fileType: 'note',
      fileSize: Buffer.byteLength(sampleContent, 'utf8'),
      extractedText: sampleContent,
      pageCount: 2,
      wordCount: sampleContent.split(/\s+/).filter(Boolean).length,
    });

    res.status(201).json({ document: doc });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to add sample lecture note.' });
  }
}

export async function updateDocument(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;
    const patch: { title?: string; folder?: string; extractedText?: string; wordCount?: number } = {};

    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      patch.title = req.body.title.trim().slice(0, 140);
    }
    if (typeof req.body?.folder === 'string' && req.body.folder.trim()) {
      patch.folder = req.body.folder.trim().slice(0, 60);
    }
    if (typeof req.body?.extractedText === 'string') {
      patch.extractedText = req.body.extractedText;
      patch.wordCount = req.body.extractedText.split(/\s+/).filter(Boolean).length;
    }

    const updated = await db.documents.updateByIdAndUser(id, userId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json({ document: updated });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to update document.' });
  }
}

export async function deleteDocument(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!._id;
    const { id } = req.params;
    const deleted = await db.documents.deleteByIdAndUser(id, userId);
    if (!deleted) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to delete document.' });
  }
}
