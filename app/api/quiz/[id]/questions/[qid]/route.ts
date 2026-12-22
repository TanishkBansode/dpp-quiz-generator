import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getFirestoreConfig } from '@/lib/firestore-rest';
import { updateSingleQuestion } from '@/lib/quiz-repository';
import { PatchQuestionSchema } from '@/lib/schemas';
import { assertSameOrigin, isValidId, jsonError, readJsonWithLimit } from '@/lib/security';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; qid: string }> },
) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const authErr = await requireAdmin(req);
  if (authErr) return authErr;

  try {
    const { id, qid } = await params;
    if (!isValidId(id) || !isValidId(qid)) {
      return jsonError('Invalid paper or question ID.', 400, 'INVALID_ID');
    }

    const fsConfig = getFirestoreConfig();
    if (!fsConfig.configured) {
      return jsonError(fsConfig.reason, 503, 'DB_NOT_CONFIGURED');
    }

    const bodyRes = await readJsonWithLimit(req, 256 * 1024);
    if (!bodyRes.ok) return bodyRes.response;

    const parsed = PatchQuestionSchema.safeParse(bodyRes.data);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || 'Invalid question payload.', 400, 'INVALID_INPUT');
    }

    const updated = await updateSingleQuestion(fsConfig.config, id, qid, parsed.data);
    if (!updated) {
      return jsonError('Question not found.', 404, 'NOT_FOUND');
    }

    return NextResponse.json({ success: true, question: updated });
  } catch (error) {
    console.error('Error updating single question:', error);
    return jsonError('Failed to update question.', 500, 'DB_ERROR');
  }
}
