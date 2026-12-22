import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getGeminiApiKeys, solveQuestionsBatch } from '@/lib/gemini';
import { SolveRequestSchema } from '@/lib/schemas';
import {
  assertSameOrigin,
  checkRateLimit,
  getClientIp,
  jsonError,
  readJsonWithLimit,
} from '@/lib/security';

export async function POST(req: Request) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const authErr = await requireAdmin(req);
  if (authErr) return authErr;

  const rate = checkRateLimit(`gemini-solve:${getClientIp(req)}`, 20, 60_000);
  if (!rate.allowed) {
    const res = jsonError('Rate limit reached for solution generation. Please wait briefly.', 429, 'RATE_LIMITED');
    res.headers.set('Retry-After', String(rate.retryAfterSec));
    return res;
  }

  if (getGeminiApiKeys().length === 0) {
    return jsonError('GEMINI_API_KEY is not configured.', 503, 'AI_NOT_CONFIGURED');
  }

  try {
    const bodyRes = await readJsonWithLimit(req, 512 * 1024);
    if (!bodyRes.ok) return bodyRes.response;

    const parsed = SolveRequestSchema.safeParse(bodyRes.data);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || 'Invalid solve request.', 400, 'INVALID_INPUT');
    }

    const result = await solveQuestionsBatch(parsed.data.questions);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error generating solutions:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate solutions.';
    return jsonError(message, 500, 'SOLVE_ERROR');
  }
}
