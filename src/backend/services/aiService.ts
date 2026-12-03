import { GoogleGenAI, Type } from '@google/genai';
import { env } from '../config/env.ts';
import { IMessage, IQuizQuestion } from '../models/schemas.ts';

const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || env.geminiApiKey || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add a valid Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isNonRetryableAiError(msg: string): boolean {
  return (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API key not valid') ||
    msg.includes('GEMINI_API_KEY is not configured') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('INVALID_ARGUMENT')
  );
}

function isTransientAiError(msg: string): boolean {
  if (isNonRetryableAiError(msg)) return false;
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('504') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('ECONNRESET') ||
    msg.includes('fetch failed') ||
    msg.includes('timed out')
  );
}

async function withTimeoutAndRetry<T>(
  operation: () => Promise<T>,
  timeoutMs = 60000,
  maxRetries = 2
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Gemini API request timed out. Please try again.'));
        }, timeoutMs);
      });
      return await Promise.race([operation(), timeoutPromise]);
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (attempt === maxRetries || !isTransientAiError(msg)) {
        throw err;
      }
      const delayMs = 1000 * Math.pow(2.5, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw lastErr;
}

function parseAiJson<T>(rawText: string | undefined, fallback = '{}'): T {
  const cleaned = (rawText || fallback)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || fallback) as T;
}

function formatAiError(error: unknown): Error {
  const msg = error instanceof Error ? error.message : String(error);
  console.error('[NEXUS AI] Gemini API Error:', msg);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('API key not valid')) {
    return new Error(
      'Gemini API key is invalid or unauthorized. Please verify GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return new Error('AI rate limit reached. Please wait a moment and try again.');
  }
  if (msg.includes('timed out')) {
    return new Error('The AI request timed out. Please try again with a shorter excerpt or try again shortly.');
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return new Error('Requested Gemini model is currently unavailable. Please try again shortly.');
  }
  return new Error(msg || 'AI generation failed.');
}

function truncateContext(text: string, maxChars = 60000): string {
  if (!text) return '';
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n\n[Truncated for length]`;
}

export async function generateTutorReply(params: {
  history: IMessage[];
  message: string;
  language: 'en' | 'so';
  documentTitle?: string | null;
  documentText?: string | null;
}): Promise<string> {
  try {
    const ai = getAiClient();
    const langInstruction =
      params.language === 'so'
        ? 'Respond primarily in natural, clear, academic Somali (Af-Soomaali). Use English technical terms in parentheses when helpful for university clarity.'
        : 'Respond in clear, structured academic English. If the student writes in Somali, respond in Somali.';

    const docContext = params.documentText
      ? `\n\nAttached Study Material ("${params.documentTitle || 'Lecture Notes'}"):\n"""\n${truncateContext(params.documentText, 30000)}\n"""\nGround your explanation in this material whenever relevant, and cite concepts from it accurately.`
      : '';

    const systemInstruction = `You are NEXUS AI Tutor, an intelligent, encouraging university study companion.
Your goal is to explain difficult concepts clearly, break down complex topics step-by-step, provide concrete examples, and help students master their coursework.
${langInstruction}
Format responses cleanly using concise paragraphs, bullet points, and bold key terms where helpful.${docContext}`;

    const recentHistory = params.history.slice(-12).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const contents = [
      ...recentHistory,
      { role: 'user', parts: [{ text: params.message }] },
    ];

    const response = await withTimeoutAndRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction,
        },
      })
    );

    const text = (response.text || '').trim();
    if (!text) {
      throw new Error('The AI tutor returned an empty response. Please try again.');
    }
    return text;
  } catch (err) {
    throw formatAiError(err);
  }
}

export async function generateStudySummary(params: {
  text: string;
  sourceName: string;
  mode: 'short' | 'detailed' | 'bullets';
  language: 'en' | 'so';
}): Promise<{
  title: string;
  summary: string;
  keyConcepts: string[];
  definitions: Array<{ term: string; definition: string }>;
  revisionNotes: string[];
}> {
  try {
    const ai = getAiClient();
    const langText = params.language === 'so' ? 'Somali (Af-Soomaali)' : 'English';

    let depthInstruction = '';
    if (params.mode === 'short') {
      depthInstruction =
        'Mode: SHORT SUMMARY. Write a concise 2-3 paragraph summary capturing only the core thesis and main takeaways. Extract 4-6 key concepts, 3-5 important definitions found in the text, and 4-5 concise key points.';
    } else if (params.mode === 'bullets') {
      depthInstruction =
        'Mode: BULLET-POINT SUMMARY. Format the "summary" field strictly as clean, well-organized bullet points (each line starting with "• ") covering every major point in the source text sequentially. Extract 5-8 key concepts, 4-7 important definitions found in the text, and 5-8 concise revision key points.';
    } else {
      depthInstruction =
        'Mode: DETAILED SUMMARY. Write a thorough, comprehensive academic summary (4-6 well-structured paragraphs covering all major arguments, mechanisms, and supporting details in the text). Extract 6-10 key concepts, 5-8 precise definitions found in the text, and 6-10 actionable revision notes.';
    }

    const prompt = `Analyze the following uploaded study document ("${params.sourceName}") and generate a structured summary in ${langText}.
${depthInstruction}

CRITICAL GROUNDING RULE:
- Base every single statement, concept, definition, and key point ONLY on the provided Source Document below.
- Do NOT add outside facts, speculation, or information not supported by the Source Document.

Source Document:
"""
${truncateContext(params.text)}
"""`;

    const response = await withTimeoutAndRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: `You are an expert academic study assistant generating strictly document-grounded summaries in ${langText}. Never invent facts outside the provided document. Return strictly valid JSON matching the schema.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Clear study guide title derived from the document' },
              summary: { type: Type.STRING, description: 'Summary text (paragraphs or bullet points depending on mode)' },
              keyConcepts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Important concepts explicitly present in the document',
              },
              definitions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                  },
                  required: ['term', 'definition'],
                },
                description: 'Key terms and their definitions grounded in the document',
              },
              revisionNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Key points and revision takeaways from the document',
              },
            },
            required: ['title', 'summary', 'keyConcepts', 'definitions', 'revisionNotes'],
          },
        },
      })
    );

    const parsed = parseAiJson<{
      title?: string;
      summary?: string;
      keyConcepts?: unknown[];
      definitions?: Array<{ term?: string; definition?: string }>;
      revisionNotes?: unknown[];
    }>(response.text);
    const summaryText = String(parsed.summary || '').trim();
    if (!summaryText) {
      throw new Error('Gemini returned an empty summary. Please try again.');
    }

    return {
      title: String(parsed.title || params.sourceName),
      summary: summaryText,
      keyConcepts: Array.isArray(parsed.keyConcepts) ? parsed.keyConcepts.map(String).filter(Boolean) : [],
      definitions: Array.isArray(parsed.definitions)
        ? parsed.definitions
            .map((d: { term?: string; definition?: string }) => ({
              term: String(d.term || '').trim(),
              definition: String(d.definition || '').trim(),
            }))
            .filter((d: { term: string; definition: string }) => d.term && d.definition)
        : [],
      revisionNotes: Array.isArray(parsed.revisionNotes) ? parsed.revisionNotes.map(String).filter(Boolean) : [],
    };
  } catch (err) {
    throw formatAiError(err);
  }
}

export async function generateQuizQuestions(params: {
  text: string;
  sourceLabel: string;
  difficulty: 'easy' | 'medium' | 'hard';
  count: number;
  questionTypes: 'mcq' | 'tf' | 'mixed';
  language: 'en' | 'so';
}): Promise<{ title: string; questions: IQuizQuestion[] }> {
  try {
    const ai = getAiClient();
    const langText = params.language === 'so' ? 'Somali (Af-Soomaali)' : 'English';

    const difficultyGuide =
      params.difficulty === 'easy'
        ? 'EASY difficulty: focus on core definitions, direct facts, and foundational ideas explicitly stated in the text.'
        : params.difficulty === 'hard'
          ? 'HARD difficulty: focus on deep synthesis, multi-step reasoning, subtle distinctions, and scenario-based application of the text.'
          : 'MEDIUM difficulty: focus on conceptual understanding, cause-and-effect relationships, and clear comparisons from the text.';

    const typeRule =
      params.questionTypes === 'mcq'
        ? 'ALL questions MUST be multiple-choice ("mcq") with EXACTLY 4 distinct answer options.'
        : params.questionTypes === 'tf'
          ? 'ALL questions MUST be True/False ("tf") with EXACTLY 2 options: ["True", "False"] (or ["Run", "Been"] in Somali).'
          : 'Include primarily multiple-choice ("mcq" with EXACTLY 4 distinct options) mixed with a few True/False ("tf" with 2 options).';

    const prompt = `Create a university-level quiz with EXACTLY ${params.count} questions in ${langText} based ONLY on the Source Material "${params.sourceLabel}".
${difficultyGuide}
${typeRule}

STRICT RULES:
1. Base every question, option, correctAnswer, and explanation ONLY on the provided Source Material.
2. For every "mcq" question, provide exactly 4 plausible, distinct options.
3. For every question, "correctAnswer" MUST match one of the strings in "options" character-for-character.
4. Provide a clear educational "explanation" citing why the correct answer is right according to the material.

Source Material:
"""
${truncateContext(params.text)}
"""`;

    const response = await withTimeoutAndRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: `You are a university professor writing accurate, strictly document-grounded exam questions in ${langText}. Return strictly valid JSON.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Concise quiz title' },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING, description: '"mcq" or "tf"' },
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctAnswer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['type', 'question', 'options', 'correctAnswer', 'explanation'],
                },
              },
            },
            required: ['title', 'questions'],
          },
        },
      })
    );

    const parsed = parseAiJson<{ title?: string; questions?: Array<Record<string, unknown>> }>(response.text);
    const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
    const questions: IQuizQuestion[] = rawQuestions
      .map(
        (
          q: {
            type?: string;
            question?: string;
            options?: string[];
            correctAnswer?: string;
            explanation?: string;
          },
          index: number
        ) => {
          const isTf = params.questionTypes === 'tf' || (params.questionTypes === 'mixed' && q.type === 'tf');
          const type: 'mcq' | 'tf' = isTf ? 'tf' : 'mcq';
          let options = Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean) : [];

          const rawCorrect = String(q.correctAnswer || '').trim();
          if (type === 'tf') {
            if (options.length !== 2) {
              options = params.language === 'so' ? ['Run', 'Been'] : ['True', 'False'];
            }
          } else {
            // Ensure exactly 4 unique options for MCQ while preserving the correct answer if included
            const unique = Array.from(new Set(options));
            if (unique.length > 4) {
              const matched = unique.find((o) => o.toLowerCase() === rawCorrect.toLowerCase());
              const others = unique.filter((o) => o !== matched).slice(0, matched ? 3 : 4);
              options = matched ? [matched, ...others] : others;
            } else {
              options = unique;
            }
            while (options.length < 4) {
              options.push(`Option ${options.length + 1}`);
            }
          }

          const exactMatch = options.find((o) => o === rawCorrect);
          const caseMatch = options.find((o) => o.toLowerCase() === rawCorrect.toLowerCase());
          const correct = exactMatch || caseMatch || options[0];

          return {
            id: `q-${index + 1}`,
            type,
            question: String(q.question || '').trim(),
            options,
            correctAnswer: correct,
            explanation: String(q.explanation || '').trim(),
          };
        }
      )
      .filter((q: IQuizQuestion) => q.question.length > 0)
      .slice(0, params.count);

    if (questions.length === 0) {
      throw new Error('Could not generate quiz questions from the provided content.');
    }

    return {
      title: String(parsed.title || `${params.sourceLabel} Quiz`),
      questions,
    };
  } catch (err) {
    throw formatAiError(err);
  }
}

export async function generateFlashcardsFromText(params: {
  text: string;
  deckName: string;
  count: number;
  language: 'en' | 'so';
}): Promise<Array<{ question: string; answer: string; topic: string }>> {
  try {
    const ai = getAiClient();
    const langText = params.language === 'so' ? 'Somali (Af-Soomaali)' : 'English';

    const prompt = `Generate EXACTLY ${params.count} active-recall study flashcards in ${langText} for the deck "${params.deckName}" based ONLY on the Study Material below.
Each flashcard must test a single clear concept with a crisp question/prompt on the front and a concise, accurate answer on the back.

CRITICAL GROUNDING RULE:
- Base every question, answer, and topic ONLY on the provided Study Material below.
- Do NOT invent facts outside the uploaded document.

Study Material:
"""
${truncateContext(params.text)}
"""`;

    const response = await withTimeoutAndRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: `You are an expert study coach creating strictly document-grounded active-recall flashcards in ${langText}. Return strictly valid JSON.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    topic: { type: Type.STRING },
                  },
                  required: ['question', 'answer', 'topic'],
                },
              },
            },
            required: ['cards'],
          },
        },
      })
    );

    const parsed = parseAiJson<{ cards?: Array<{ question?: string; answer?: string; topic?: string }> }>(
      response.text
    );
    const cards = Array.isArray(parsed.cards) ? parsed.cards : [];
    const formatted = cards
      .map((c) => ({
        question: String(c.question || '').trim(),
        answer: String(c.answer || '').trim(),
        topic: String(c.topic || params.deckName).trim() || params.deckName,
      }))
      .filter((c) => c.question.length > 0 && c.answer.length > 0)
      .slice(0, params.count);

    if (formatted.length === 0) {
      throw new Error('Could not generate flashcards from the provided material.');
    }
    return formatted;
  } catch (err) {
    throw formatAiError(err);
  }
}
