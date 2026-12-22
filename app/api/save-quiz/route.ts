import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getFirestoreConfig } from '@/lib/firestore-rest';
import { createPaperV2 } from '@/lib/quiz-repository';
import { SaveQuizSchema } from '@/lib/schemas';
import { assertSameOrigin, jsonError, readJsonWithLimit } from '@/lib/security';

export async function POST(req: Request) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const authErr = await requireAdmin(req);
  if (authErr) return authErr;

  try {
    const fsConfig = getFirestoreConfig();
    if (!fsConfig.configured) {
      return jsonError(fsConfig.reason, 503, 'DB_NOT_CONFIGURED');
    }

    const bodyRes = await readJsonWithLimit(req, 4 * 1024 * 1024);
    if (!bodyRes.ok) return bodyRes.response;

    const parsed = SaveQuizSchema.safeParse(bodyRes.data);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || 'Invalid paper payload.', 400, 'INVALID_INPUT');
    }

    const { quizId, meta } = await createPaperV2(fsConfig.config, {
      ...parsed.data,
      // Default newly saved papers to draft so admins review before publishing
      status: parsed.data.status ?? 'draft',
    });

    return NextResponse.json({ success: true, quizId, meta }, { status: 201 });
  } catch (error) {
    console.error('Error saving paper:', error);
    return jsonError('Failed to save paper.', 500, 'DB_ERROR');
  }
}
