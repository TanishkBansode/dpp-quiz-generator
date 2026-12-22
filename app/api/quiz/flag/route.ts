import { NextResponse } from 'next/server';
import { createDocument, getFirestoreConfig } from '@/lib/firestore-rest';
import { getPaperWithQuestions } from '@/lib/quiz-repository';
import { FlagQuestionSchema } from '@/lib/schemas';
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

  const ip = getClientIp(req);
  const rate = checkRateLimit(`flag:${ip}`, 10, 60_000);
  if (!rate.allowed) {
    const res = jsonError('Too many reports submitted. Please try again shortly.', 429, 'RATE_LIMITED');
    res.headers.set('Retry-After', String(rate.retryAfterSec));
    return res;
  }

  try {
    const fsConfig = getFirestoreConfig();
    if (!fsConfig.configured) {
      return jsonError(fsConfig.reason, 503, 'DB_NOT_CONFIGURED');
    }

    const bodyRes = await readJsonWithLimit(req, 4096);
    if (!bodyRes.ok) return bodyRes.response;

    const parsed = FlagQuestionSchema.safeParse(bodyRes.data);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || 'Invalid report payload.', 400, 'INVALID_INPUT');
    }

    const paper = await getPaperWithQuestions(fsConfig.config, parsed.data.quizId, {
      includeDrafts: false,
    });
    if (!paper) {
      return jsonError('Paper not found.', 404, 'NOT_FOUND');
    }

    const question =
      (parsed.data.questionId
        ? paper.questions.find(q => q.id === parsed.data.questionId)
        : undefined) ?? paper.questions[parsed.data.questionIndex];

    if (!question) {
      return jsonError('Question not found in paper.', 404, 'NOT_FOUND');
    }

    const created = await createDocument(fsConfig.config, 'reports', {
      quizId: paper.id,
      quizTitle: paper.title,
      questionId: question.id,
      questionOrder: question.order,
      questionIndex: question.order,
      questionSnapshot: {
        question: question.question,
        options: question.options,
        correctOption: question.correctOption,
        solution: question.solution,
      },
      reason: parsed.data.reason,
      status: 'pending',
      createdAt: new Date(),
    });

    return NextResponse.json({ success: true, reportId: created.id }, { status: 201 });
  } catch (error) {
    console.error('Error flagging question:', error);
    return jsonError('Failed to submit report.', 500, 'DB_ERROR');
  }
}
