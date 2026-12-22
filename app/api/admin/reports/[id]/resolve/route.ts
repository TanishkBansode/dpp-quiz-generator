import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import {
  commitBatch,
  getDocument,
  getFirestoreConfig,
  patchDocument,
  runQuery,
  type BatchWriteOp,
} from '@/lib/firestore-rest';
import { getGeminiApiKeys, regenerateReportedSolution } from '@/lib/gemini';
import { getPaperWithQuestions, mapReportRecord, updateSingleQuestion } from '@/lib/quiz-repository';
import { ResolveReportSchema } from '@/lib/schemas';
import { assertSameOrigin, isValidId, jsonError, readJsonWithLimit } from '@/lib/security';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const authErr = await requireAdmin(req);
  if (authErr) return authErr;

  try {
    const { id } = await params;
    if (!isValidId(id)) {
      return jsonError('Invalid report ID.', 400, 'INVALID_ID');
    }

    const fsConfig = getFirestoreConfig();
    if (!fsConfig.configured) {
      return jsonError(fsConfig.reason, 503, 'DB_NOT_CONFIGURED');
    }

    const bodyRes = await readJsonWithLimit(req, 128 * 1024);
    if (!bodyRes.ok) return bodyRes.response;

    const parsed = ResolveReportSchema.safeParse(bodyRes.data);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || 'Invalid resolution payload.', 400, 'INVALID_INPUT');
    }

    const reportDoc = await getDocument(fsConfig.config, `reports/${id}`);
    if (!reportDoc) {
      return jsonError('Report not found.', 404, 'NOT_FOUND');
    }
    const report = mapReportRecord(reportDoc);

    // Dismiss without touching the quiz question
    if (parsed.data.action === 'dismiss') {
      await patchDocument(fsConfig.config, `reports/${id}`, {
        status: 'dismissed',
        resolutionNote: parsed.data.resolutionNote ?? '',
        resolvedAt: new Date(),
      });
      return NextResponse.json({ success: true, status: 'dismissed' });
    }

    const paper = await getPaperWithQuestions(fsConfig.config, report.quizId, {
      includeDrafts: true,
    });
    if (!paper) {
      return jsonError('Associated paper not found.', 404, 'NOT_FOUND');
    }

    const targetQuestion =
      (report.questionId ? paper.questions.find(q => q.id === report.questionId) : undefined) ??
      paper.questions[report.questionOrder];
    if (!targetQuestion) {
      return jsonError('Question not found in paper.', 404, 'NOT_FOUND');
    }

    if (parsed.data.action === 'regenerate') {
      if (getGeminiApiKeys().length === 0) {
        return jsonError('GEMINI_API_KEY is not configured.', 503, 'AI_NOT_CONFIGURED');
      }

      const regenerated = await regenerateReportedSolution({
        question: targetQuestion.question,
        options: targetQuestion.options,
        previousOption: targetQuestion.correctOption,
        previousSolution: targetQuestion.solution,
        userReason: report.reason,
      });

      // Return diff preview without mutating DB so admin approves before saving
      if (parsed.data.previewOnly) {
        return NextResponse.json({
          preview: true,
          previous: {
            correctOption: targetQuestion.correctOption,
            solution: targetQuestion.solution,
          },
          proposed: regenerated,
        });
      }

      await updateSingleQuestion(fsConfig.config, paper.id, targetQuestion.id, {
        correctOption: regenerated.correctOption,
        solution: regenerated.solution,
        solutionStatus: 'generated',
        keyConflict: false,
        hasDiagramWarning: targetQuestion.hasDiagramWarning || regenerated.hasDiagramWarning,
        generationMeta: regenerated.generationMeta,
      });
    } else {
      await updateSingleQuestion(fsConfig.config, paper.id, targetQuestion.id, {
        correctOption: parsed.data.correctOption,
        solution: parsed.data.solution,
        solutionStatus: 'edited',
        keyConflict: false,
      });
    }

    // Resolve this report AND any duplicate pending reports for the same question
    const duplicateReports = await runQuery(fsConfig.config, '', {
      collectionId: 'reports',
      filters: [
        { field: 'quizId', op: 'EQUAL', value: paper.id },
        { field: 'status', op: 'EQUAL', value: 'pending' },
      ],
      selectFields: ['questionId', 'questionOrder', 'questionIndex'],
      limit: 200,
    });

    const now = new Date();
    const ops: BatchWriteOp[] = [];
    const matchedIds = new Set<string>([id]);
    for (const dup of duplicateReports) {
      const dupQid = typeof dup.data.questionId === 'string' ? dup.data.questionId : '';
      const dupOrder =
        typeof dup.data.questionOrder === 'number'
          ? dup.data.questionOrder
          : typeof dup.data.questionIndex === 'number'
            ? dup.data.questionIndex
            : -1;
      if (dupQid === targetQuestion.id || (!dupQid && dupOrder === targetQuestion.order)) {
        matchedIds.add(dup.id);
      }
    }

    const note = parsed.data.action === 'manual' ? parsed.data.resolutionNote ?? '' : 'Resolved via AI regeneration with student feedback.';
    for (const repId of matchedIds) {
      ops.push({
        type: 'patch',
        path: `reports/${repId}`,
        data: {
          status: 'resolved',
          resolutionNote: note,
          resolvedAt: now,
        },
      });
    }
    await commitBatch(fsConfig.config, ops);

    return NextResponse.json({
      success: true,
      resolvedCount: matchedIds.size,
      resolvedIds: Array.from(matchedIds),
    });
  } catch (error) {
    console.error('Error resolving report:', error);
    const message = error instanceof Error ? error.message : 'Failed to resolve report.';
    return jsonError(message, 500, 'RESOLVE_ERROR');
  }
}
