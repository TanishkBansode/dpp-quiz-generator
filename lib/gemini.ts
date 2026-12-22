import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import {
  GeminiExtractItemSchema,
  GeminiSolveItemSchema,
} from '@/lib/schemas';
import {
  EXTRACT_PROMPT_VERSION,
  EXTRACT_SYSTEM_PROMPT,
  REGEN_PROMPT_VERSION,
  SOLVE_PROMPT_VERSION,
  buildRegenerateWithReasonPrompt,
  buildSolvePrompt,
} from '@/lib/prompts';
import type { GenerationMeta, OptionKey, QuestionOptions } from '@/types/quiz';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const DEFAULT_TIMEOUT_MS = 45_000;

export function getGeminiApiKeys(): string[] {
  const raw = process.env.GEMINI_API_KEY;
  if (!raw || raw === 'your_gemini_api_key_here') return [];
  return raw
    .split(',')
    .map(k => k.trim())
    .filter(Boolean);
}

export function getGeminiModel(purpose: 'extract' | 'solve' | 'regen'): string {
  const fallback = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  if (purpose === 'extract') {
    return process.env.GEMINI_EXTRACT_MODEL?.trim() || fallback;
  }
  return process.env.GEMINI_SOLVE_MODEL?.trim() || fallback;
}

export interface ExtractQuestionOutput {
  question: string;
  options: QuestionOptions;
  correctOption: OptionKey | null;
  extractedAnswerKey: OptionKey | null;
  hasDiagramWarning: boolean;
}

export interface SolveQuestionInput {
  id?: string;
  question: string;
  options: QuestionOptions;
  correctOption?: OptionKey | null;
  extractedAnswerKey?: OptionKey | null;
  hasDiagramWarning?: boolean;
}

export interface SolveQuestionOutput extends SolveQuestionInput {
  correctOption: OptionKey | null;
  extractedAnswerKey: OptionKey | null;
  keyConflict: boolean;
  solution: string;
  solutionStatus: 'generated' | 'error';
  hasDiagramWarning: boolean;
  generationMeta?: GenerationMeta;
}

export interface GeminiUsage {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function isQuotaError(error: unknown): boolean {
  const err = error as { message?: string; status?: number };
  const msg = (err?.message || '').toLowerCase();
  return err?.status === 429 || msg.includes('429') || msg.includes('quota') || msg.includes('resource_exhausted');
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Gemini request timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callWithKeyRotation<T>(
  apiKeys: string[],
  startIndex: number,
  fn: (ai: GoogleGenAI) => Promise<T>,
  maxAttempts?: number,
): Promise<T> {
  const attempts = maxAttempts ?? Math.min(6, Math.max(2, apiKeys.length * 2));
  let keyIdx = startIndex % apiKeys.length;
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const ai = new GoogleGenAI({ apiKey: apiKeys[keyIdx] });
      return await withTimeout(fn(ai), DEFAULT_TIMEOUT_MS);
    } catch (error) {
      lastError = error;
      if (attempt === attempts - 1) break;
      const quota = isQuotaError(error);
      if (apiKeys.length > 1) {
        keyIdx = (keyIdx + 1) % apiKeys.length;
      }
      const delayMs = quota
        ? 600 + Math.random() * 400
        : Math.min(8000, Math.pow(2, attempt) * 1000 + Math.random() * 400);
      await sleep(delayMs);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Gemini API call failed');
}

export async function extractQuestionsFromPdfBytes(
  pdfBytes: Uint8Array,
  options: { modelOverride?: string; apiKeys?: string[] } = {},
): Promise<{
  questions: ExtractQuestionOutput[];
  model: string;
  promptVersion: string;
  usage?: GeminiUsage;
}> {
  const apiKeys = options.apiKeys ?? getGeminiApiKeys();
  if (apiKeys.length === 0) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  const model = options.modelOverride || getGeminiModel('extract');
  const base64Data = uint8ToBase64(pdfBytes);

  const response = await callWithKeyRotation(apiKeys, 0, ai =>
    ai.models.generateContent({
      model,
      contents: [
        { inlineData: { data: base64Data, mimeType: 'application/pdf' } },
        { text: EXTRACT_SYSTEM_PROMPT },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: {
                type: Type.OBJECT,
                properties: {
                  A: { type: Type.STRING },
                  B: { type: Type.STRING },
                  C: { type: Type.STRING },
                  D: { type: Type.STRING },
                },
                required: ['A', 'B', 'C', 'D'],
              },
              correctOption: { type: Type.STRING, nullable: true },
              hasDiagramWarning: { type: Type.BOOLEAN },
            },
            required: ['question', 'options', 'correctOption', 'hasDiagramWarning'],
          },
        },
      },
    }),
  );

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Empty response received from Gemini during PDF extraction.');
  }

  const parsed = z.array(GeminiExtractItemSchema).safeParse(JSON.parse(rawText));
  if (!parsed.success) {
    throw new Error(`Extraction response failed schema validation: ${parsed.error.message}`);
  }

  const questions: ExtractQuestionOutput[] = parsed.data.map(item => ({
    question: item.question.trim(),
    options: {
      A: item.options.A.trim(),
      B: item.options.B.trim(),
      C: item.options.C.trim(),
      D: item.options.D.trim(),
    },
    correctOption: item.correctOption ?? null,
    extractedAnswerKey: item.correctOption ?? null,
    hasDiagramWarning: Boolean(item.hasDiagramWarning),
  }));

  return {
    questions,
    model,
    promptVersion: EXTRACT_PROMPT_VERSION,
    usage: response.usageMetadata as GeminiUsage | undefined,
  };
}

/**
 * Pure helper merging AI solve results back onto input questions by explicit index
 * (never by question text string), preserving extractedAnswerKey and flagging conflicts.
 */
export function mergeSolvedBatch(
  inputs: SolveQuestionInput[],
  aiItems: Array<{
    index: number;
    solution: string;
    correctOption: OptionKey;
    hasDiagramWarning?: boolean;
    isAmbiguous?: boolean;
  }>,
  meta: { model: string; promptVersion: string; generatedAt: string },
): SolveQuestionOutput[] {
  const byIndex = new Map(aiItems.map(item => [item.index, item]));

  return inputs.map((input, idx) => {
    const solved = byIndex.get(idx);
    const extractedKey = input.extractedAnswerKey ?? input.correctOption ?? null;

    if (!solved) {
      return {
        ...input,
        correctOption: extractedKey,
        extractedAnswerKey: extractedKey,
        keyConflict: false,
        solution: '*Error generating solution: missing result for this question. Please retry.*',
        solutionStatus: 'error',
        hasDiagramWarning: Boolean(input.hasDiagramWarning),
      };
    }

    const keyConflict = Boolean(extractedKey && solved.correctOption !== extractedKey);
    // Preserve explicit PDF answer key as primary when present, while flagging the conflict for admin review
    const finalOption: OptionKey = extractedKey ?? solved.correctOption;
    const prefix = solved.isAmbiguous
      ? '> **Note:** This question appears ambiguous or incomplete. Review carefully.\n\n'
      : '';
    const conflictNote = keyConflict
      ? `> **Answer Key Conflict:** PDF key says **${extractedKey}**, AI derived **${solved.correctOption}**. Admin review required.\n\n`
      : '';

    return {
      ...input,
      correctOption: finalOption,
      extractedAnswerKey: extractedKey,
      keyConflict,
      solution: `${conflictNote}${prefix}${solved.solution.trim()}`,
      solutionStatus: 'generated',
      hasDiagramWarning: Boolean(input.hasDiagramWarning || solved.hasDiagramWarning),
      generationMeta: {
        model: meta.model,
        promptVersion: meta.promptVersion,
        generatedAt: meta.generatedAt,
        inputKeyProvided: Boolean(extractedKey),
      },
    };
  });
}

export async function solveQuestionsBatch(
  questions: SolveQuestionInput[],
  options: { modelOverride?: string; apiKeys?: string[]; startKeyIndex?: number } = {},
): Promise<{
  questions: SolveQuestionOutput[];
  model: string;
  promptVersion: string;
  usage?: GeminiUsage;
}> {
  const apiKeys = options.apiKeys ?? getGeminiApiKeys();
  if (apiKeys.length === 0) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  const model = options.modelOverride || getGeminiModel('solve');
  const prompt = buildSolvePrompt(
    questions.map((q, index) => ({
      index,
      question: q.question,
      options: q.options,
      hasDiagramWarning: q.hasDiagramWarning,
    })),
  );

  const response = await callWithKeyRotation(apiKeys, options.startKeyIndex ?? 0, ai =>
    ai.models.generateContent({
      model,
      contents: [{ text: prompt }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              index: { type: Type.INTEGER },
              solution: { type: Type.STRING },
              correctOption: { type: Type.STRING },
              hasDiagramWarning: { type: Type.BOOLEAN },
              isAmbiguous: { type: Type.BOOLEAN },
            },
            required: ['index', 'solution', 'correctOption'],
          },
        },
      },
    }),
  );

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Empty response received from Gemini while generating solutions.');
  }

  const parsed = z.array(GeminiSolveItemSchema).safeParse(JSON.parse(rawText));
  if (!parsed.success) {
    throw new Error(`Solve response failed schema validation: ${parsed.error.message}`);
  }

  const merged = mergeSolvedBatch(questions, parsed.data, {
    model,
    promptVersion: SOLVE_PROMPT_VERSION,
    generatedAt: new Date().toISOString(),
  });

  return {
    questions: merged,
    model,
    promptVersion: SOLVE_PROMPT_VERSION,
    usage: response.usageMetadata as GeminiUsage | undefined,
  };
}

export async function regenerateReportedSolution(
  input: {
    question: string;
    options: QuestionOptions;
    previousOption: OptionKey | null;
    previousSolution: string;
    userReason: string;
  },
  options: { modelOverride?: string; apiKeys?: string[] } = {},
): Promise<{
  correctOption: OptionKey;
  solution: string;
  hasDiagramWarning: boolean;
  isAmbiguous: boolean;
  generationMeta: GenerationMeta;
}> {
  const apiKeys = options.apiKeys ?? getGeminiApiKeys();
  if (apiKeys.length === 0) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  const model = options.modelOverride || getGeminiModel('regen');
  const prompt = buildRegenerateWithReasonPrompt(input);

  const response = await callWithKeyRotation(apiKeys, 0, ai =>
    ai.models.generateContent({
      model,
      contents: [{ text: prompt }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            index: { type: Type.INTEGER },
            correctOption: { type: Type.STRING },
            solution: { type: Type.STRING },
            hasDiagramWarning: { type: Type.BOOLEAN },
            isAmbiguous: { type: Type.BOOLEAN },
          },
          required: ['index', 'correctOption', 'solution'],
        },
      },
    }),
  );

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Empty response received from Gemini during regeneration.');
  }

  const parsed = GeminiSolveItemSchema.safeParse(JSON.parse(rawText));
  if (!parsed.success) {
    throw new Error(`Regeneration response failed schema validation: ${parsed.error.message}`);
  }

  return {
    correctOption: parsed.data.correctOption,
    solution: parsed.data.solution.trim(),
    hasDiagramWarning: Boolean(parsed.data.hasDiagramWarning),
    isAmbiguous: Boolean(parsed.data.isAmbiguous),
    generationMeta: {
      model,
      promptVersion: REGEN_PROMPT_VERSION,
      generatedAt: new Date().toISOString(),
      inputKeyProvided: Boolean(input.previousOption),
    },
  };
}
