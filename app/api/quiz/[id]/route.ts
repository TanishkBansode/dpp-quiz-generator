import { NextResponse } from 'next/server';
import { getAdminSession, requireAdmin } from '@/lib/auth';
import { getFirestoreConfig, patchDocument } from '@/lib/firestore-rest';
import {
  deletePaperCascade,
  getPaperWithQuestions,
  replacePaperQuestions,
} from '@/lib/quiz-repository';
import { PatchQuizMetaSchema } from '@/lib/schemas';
import { assertSameOrigin, isValidId, jsonError, readJsonWithLimit } from '@/lib/security';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!isValidId(id)) {
      return jsonError('Invalid paper ID.', 400, 'INVALID_ID');
    }

    const fsConfig = getFirestoreConfig();
    if (!fsConfig.configured) {
      return jsonError(fsConfig.reason, 503, 'DB_NOT_CONFIGURED');
    }

    const session = await getAdminSession(req);
    const paper = await getPaperWithQuestions(fsConfig.config, id, {
      includeDrafts: Boolean(session),
    });

    if (!paper) {
      return jsonError('Paper not found.', 404, 'NOT_FOUND');
    }

    const res = NextResponse.json(paper);
    if (!session && paper.status === 'published') {
      res.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
    } else {
      res.headers.set('Cache-Control', 'no-store');
    }
    return res;
  } catch (error) {
    console.error('Error fetching paper:', error);
    return jsonError('Failed to load paper.', 500, 'DB_ERROR');
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const authErr = await requireAdmin(req);
  if (authErr) return authErr;

  try {
    const { id } = await params;
    if (!isValidId(id)) {
      return jsonError('Invalid paper ID.', 400, 'INVALID_ID');
    }

    const fsConfig = getFirestoreConfig();
    if (!fsConfig.configured) {
      return jsonError(fsConfig.reason, 503, 'DB_NOT_CONFIGURED');
    }

    const bodyRes = await readJsonWithLimit(req, 2 * 1024 * 1024);
    if (!bodyRes.ok) return bodyRes.response;

    const parsed = PatchQuizMetaSchema.safeParse(bodyRes.data);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || 'Invalid update payload.', 400, 'INVALID_INPUT');
    }

    const { questions, ...metaFields } = parsed.data;
    const now = new Date();
    const updatePayload: Record<string, unknown> = { updatedAt: now };

    if (metaFields.title !== undefined) updatePayload.title = metaFields.title;
    if (metaFields.status !== undefined) updatePayload.status = metaFields.status;
    if (metaFields.subject !== undefined) updatePayload.subject = metaFields.subject;
    if (metaFields.chapter !== undefined) updatePayload.chapter = metaFields.chapter;
    if (metaFields.difficulty !== undefined) updatePayload.difficulty = metaFields.difficulty;
    if (metaFields.tags !== undefined) updatePayload.tags = metaFields.tags;
    if (metaFields.defaultDurationMin !== undefined) {
      updatePayload.defaultDurationMin = metaFields.defaultDurationMin;
    }
    if (metaFields.markingScheme !== undefined) {
      updatePayload.markingScheme = metaFields.markingScheme;
    }

    let counters: { questionCount: number; solvedCount: number; keyConflictCount: number } | undefined;
    if (questions !== undefined) {
      counters = await replacePaperQuestions(fsConfig.config, id, questions);
    }

    await patchDocument(fsConfig.config, `quizzes/${id}`, updatePayload);

    return NextResponse.json({ success: true, counters });
  } catch (error) {
    console.error('Error updating paper:', error);
    return jsonError('Failed to update paper.', 500, 'DB_ERROR');
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = assertSameOrigin(req, { requireJson: false });
  if (csrfErr) return csrfErr;

  const authErr = await requireAdmin(req);
  if (authErr) return authErr;

  try {
    const { id } = await params;
    if (!isValidId(id)) {
      return jsonError('Invalid paper ID.', 400, 'INVALID_ID');
    }

    const fsConfig = getFirestoreConfig();
    if (!fsConfig.configured) {
      return jsonError(fsConfig.reason, 503, 'DB_NOT_CONFIGURED');
    }

    const deleted = await deletePaperCascade(fsConfig.config, id);
    return NextResponse.json({ success: true, ...deleted });
  } catch (error) {
    console.error('Error deleting paper:', error);
    return jsonError('Failed to delete paper.', 500, 'DB_ERROR');
  }
}
