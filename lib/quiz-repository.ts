import {
  DEFAULT_MARKING_SCHEME,
  type Difficulty,
  type MarkingScheme,
  type OptionKey,
  type PaperDetail,
  type PaperMeta,
  type PaperSourceMeta,
  type PaperStatus,
  type QuestionRecord,
  type ReportRecord,
  type ReportStatus,
  type SolutionStatus,
  type Subject,
} from '@/types/quiz';
import {
  commitBatch,
  deleteDocument,
  generateDocId,
  getDocument,
  listAllInCollection,
  patchDocument,
  runQuery,
  type BatchWriteOp,
  type DecodedDoc,
  type FirestoreConfig,
  type PlainObject,
} from '@/lib/firestore-rest';

export type ReadMode = 'legacy' | 'dual' | 'v2';

export function getReadMode(): ReadMode {
  const raw = (process.env.READ_MODE || 'dual').toLowerCase().trim();
  if (raw === 'legacy' || raw === 'v2') return raw;
  return 'dual';
}

export function formatQuestionId(index: number): string {
  return `q_${String(index + 1).padStart(4, '0')}`;
}

export function isSolvedSolution(solution: string | undefined, status?: SolutionStatus): boolean {
  if (status === 'generated' || status === 'edited') return true;
  if (status === 'pending' || status === 'error') return false;
  if (!solution || !solution.trim()) return false;
  if (solution === '*Solution pending generation*') return false;
  if (solution.includes('Error generating solution')) return false;
  if (solution.includes('Solution generation failed')) return false;
  if (solution.includes('Solution could not be parsed')) return false;
  return true;
}

export function computePaperCounters(questions: Array<Pick<QuestionRecord, 'solution' | 'solutionStatus' | 'keyConflict'>>) {
  let solvedCount = 0;
  let keyConflictCount = 0;
  for (const q of questions) {
    if (isSolvedSolution(q.solution, q.solutionStatus)) solvedCount++;
    if (q.keyConflict) keyConflictCount++;
  }
  return {
    questionCount: questions.length,
    solvedCount,
    keyConflictCount,
  };
}

function asOptionKey(val: unknown): OptionKey | null {
  return val === 'A' || val === 'B' || val === 'C' || val === 'D' ? val : null;
}

function asMarkingScheme(raw: unknown): MarkingScheme {
  if (raw && typeof raw === 'object') {
    const m = raw as Record<string, unknown>;
    if (
      typeof m.correct === 'number' &&
      typeof m.incorrect === 'number' &&
      typeof m.unanswered === 'number'
    ) {
      return { correct: m.correct, incorrect: m.incorrect, unanswered: m.unanswered };
    }
  }
  return { ...DEFAULT_MARKING_SCHEME };
}

export function mapQuestionRecord(raw: PlainObject, fallbackId: string, fallbackOrder: number): QuestionRecord {
  const optionsRaw = (raw.options as Record<string, unknown> | undefined) ?? {};
  const solution = typeof raw.solution === 'string' ? raw.solution : '*Solution pending generation*';
  const rawStatus = raw.solutionStatus;
  const solutionStatus: SolutionStatus =
    rawStatus === 'pending' || rawStatus === 'generated' || rawStatus === 'edited' || rawStatus === 'error'
      ? rawStatus
      : isSolvedSolution(solution)
        ? 'generated'
        : 'pending';

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    order: typeof raw.order === 'number' ? raw.order : fallbackOrder,
    question: typeof raw.question === 'string' ? raw.question : '',
    options: {
      A: typeof optionsRaw.A === 'string' ? optionsRaw.A : '',
      B: typeof optionsRaw.B === 'string' ? optionsRaw.B : '',
      C: typeof optionsRaw.C === 'string' ? optionsRaw.C : '',
      D: typeof optionsRaw.D === 'string' ? optionsRaw.D : '',
    },
    correctOption: asOptionKey(raw.correctOption),
    extractedAnswerKey: asOptionKey(raw.extractedAnswerKey),
    keyConflict: Boolean(raw.keyConflict),
    solution,
    solutionStatus,
    hasDiagramWarning: Boolean(raw.hasDiagramWarning),
    adminMessage: typeof raw.adminMessage === 'string' ? raw.adminMessage : undefined,
    generationMeta:
      raw.generationMeta && typeof raw.generationMeta === 'object'
        ? (raw.generationMeta as QuestionRecord['generationMeta'])
        : undefined,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

export function mapPaperMeta(doc: DecodedDoc): PaperMeta {
  const d = doc.data;
  const legacyQuestions = Array.isArray(d.questions) ? (d.questions as PlainObject[]) : null;
  const schemaVersion: 1 | 2 = d.schemaVersion === 2 ? 2 : 1;
  const status: PaperStatus =
    d.status === 'draft' || d.status === 'deleting' || d.status === 'published'
      ? d.status
      : 'published'; // legacy v1 papers default to published so existing links keep working

  const fallbackCounts = legacyQuestions
    ? computePaperCounters(
        legacyQuestions.map((q, idx) => mapQuestionRecord(q, `legacy_${idx}`, idx)),
      )
    : { questionCount: 0, solvedCount: 0, keyConflictCount: 0 };

  const createdAt = typeof d.createdAt === 'string' ? d.createdAt : new Date(0).toISOString();
  const updatedAt = typeof d.updatedAt === 'string' ? d.updatedAt : createdAt;

  return {
    id: doc.id,
    schemaVersion,
    status,
    title: typeof d.title === 'string' && d.title ? d.title : 'Untitled Paper',
    subject: (d.subject as Subject) || 'mixed',
    chapter: typeof d.chapter === 'string' && d.chapter ? d.chapter : undefined,
    difficulty: (d.difficulty as Difficulty) || 'mixed',
    tags: Array.isArray(d.tags) ? d.tags.filter((t): t is string => typeof t === 'string') : [],
    questionCount: typeof d.questionCount === 'number' ? d.questionCount : fallbackCounts.questionCount,
    solvedCount: typeof d.solvedCount === 'number' ? d.solvedCount : fallbackCounts.solvedCount,
    keyConflictCount:
      typeof d.keyConflictCount === 'number' ? d.keyConflictCount : fallbackCounts.keyConflictCount,
    defaultDurationMin: typeof d.defaultDurationMin === 'number' ? d.defaultDurationMin : undefined,
    markingScheme: asMarkingScheme(d.markingScheme),
    sourceMeta:
      d.sourceMeta && typeof d.sourceMeta === 'object'
        ? (d.sourceMeta as PaperSourceMeta)
        : undefined,
    legacyQuestionsPresent: Boolean(d.legacyQuestionsPresent || legacyQuestions),
    createdAt,
    updatedAt,
  };
}

export async function listPapers(
  config: FirestoreConfig,
  options: { includeDrafts: boolean; limit?: number; subject?: Subject } = { includeDrafts: false },
): Promise<PaperMeta[]> {
  // Select only metadata fields so legacy v1 docs never pull giant questions[] payloads on GET /api/quizzes
  const docs = await runQuery(config, '', {
    collectionId: 'quizzes',
    orderBy: { field: 'createdAt', direction: 'DESCENDING' },
    limit: options.limit ?? 100,
    selectFields: [
      'schemaVersion',
      'status',
      'title',
      'subject',
      'chapter',
      'difficulty',
      'tags',
      'questionCount',
      'solvedCount',
      'keyConflictCount',
      'defaultDurationMin',
      'markingScheme',
      'sourceMeta',
      'legacyQuestionsPresent',
      'createdAt',
      'updatedAt',
    ],
  });

  const mapped: PaperMeta[] = [];
  for (const doc of docs) {
    const meta = mapPaperMeta(doc);
    if (meta.status === 'deleting') continue;
    if (!options.includeDrafts && meta.status !== 'published') continue;
    if (options.subject && meta.subject !== options.subject) continue;

    // For legacy v1 papers missing denormalized questionCount, leave as-is unless explicitly migrated
    mapped.push(meta);
  }
  return mapped;
}

export async function getPaperWithQuestions(
  config: FirestoreConfig,
  quizId: string,
  options: { includeDrafts?: boolean; readMode?: ReadMode } = {},
): Promise<PaperDetail | null> {
  const mode = options.readMode ?? getReadMode();
  const doc = await getDocument(config, `quizzes/${quizId}`);
  if (!doc) return null;

  const meta = mapPaperMeta(doc);
  if (meta.status === 'deleting') return null;
  if (!options.includeDrafts && meta.status !== 'published') return null;

  let questions: QuestionRecord[] = [];
  const legacyRaw = Array.isArray(doc.data.questions) ? (doc.data.questions as PlainObject[]) : null;

  const loadFromSubcollection = async (): Promise<QuestionRecord[]> => {
    const subDocs = await listAllInCollection(config, `quizzes/${quizId}/questions`, {
      pageSize: 200,
    });
    return subDocs
      .map((sd, idx) => mapQuestionRecord(sd.data, sd.id, idx))
      .sort((a, b) => a.order - b.order);
  };

  if (mode === 'legacy') {
    questions = (legacyRaw ?? []).map((q, idx) => mapQuestionRecord(q, `legacy_${idx}`, idx));
  } else if (mode === 'v2') {
    questions = await loadFromSubcollection();
  } else {
    // dual: prefer subcollection when schemaVersion === 2, otherwise fall back to legacy array
    if (meta.schemaVersion === 2) {
      questions = await loadFromSubcollection();
      if (questions.length === 0 && legacyRaw && legacyRaw.length > 0) {
        questions = legacyRaw.map((q, idx) => mapQuestionRecord(q, `legacy_${idx}`, idx));
      }
    } else if (legacyRaw) {
      questions = legacyRaw.map((q, idx) => mapQuestionRecord(q, `legacy_${idx}`, idx));
    } else {
      questions = await loadFromSubcollection();
    }
  }

  // Attach transient pending report counts (never written back to Firestore)
  try {
    const pendingReports = await runQuery(config, '', {
      collectionId: 'reports',
      filters: [
        { field: 'quizId', op: 'EQUAL', value: quizId },
        { field: 'status', op: 'EQUAL', value: 'pending' },
      ],
      selectFields: ['questionId', 'questionOrder', 'questionIndex'],
      limit: 500,
    });

    const countByQuestionId = new Map<string, number>();
    const countByOrder = new Map<number, number>();
    for (const rep of pendingReports) {
      const qid = typeof rep.data.questionId === 'string' ? rep.data.questionId : null;
      const order =
        typeof rep.data.questionOrder === 'number'
          ? rep.data.questionOrder
          : typeof rep.data.questionIndex === 'number'
            ? rep.data.questionIndex
            : null;
      if (qid) countByQuestionId.set(qid, (countByQuestionId.get(qid) ?? 0) + 1);
      else if (order !== null) countByOrder.set(order, (countByOrder.get(order) ?? 0) + 1);
    }

    questions = questions.map(q => ({
      ...q,
      pendingReportsCount: (countByQuestionId.get(q.id) ?? 0) + (countByOrder.get(q.order) ?? 0),
    }));
  } catch (err) {
    console.error('Non-fatal error fetching pending report counts:', err);
  }

  const counters = computePaperCounters(questions);
  return {
    ...meta,
    ...counters,
    questions,
  };
}

export async function createPaperV2(
  config: FirestoreConfig,
  input: {
    title: string;
    status?: PaperStatus;
    subject?: Subject;
    chapter?: string;
    difficulty?: Difficulty;
    tags?: string[];
    defaultDurationMin?: number;
    markingScheme?: MarkingScheme;
    sourceMeta?: PaperSourceMeta;
    questions: Array<Partial<QuestionRecord> & { question: string; options: QuestionRecord['options'] }>;
  },
): Promise<{ quizId: string; meta: PaperMeta }> {
  const quizId = generateDocId();
  const now = new Date().toISOString();

  const normalizedQuestions: QuestionRecord[] = input.questions.map((q, idx) => {
    const id = q.id || formatQuestionId(idx);
    const solution = q.solution?.trim() ? q.solution : '*Solution pending generation*';
    const solutionStatus: SolutionStatus =
      q.solutionStatus ?? (isSolvedSolution(solution) ? 'generated' : 'pending');
    return {
      id,
      order: idx,
      question: q.question,
      options: q.options,
      correctOption: q.correctOption ?? null,
      extractedAnswerKey: q.extractedAnswerKey ?? null,
      keyConflict: Boolean(q.keyConflict),
      solution,
      solutionStatus,
      hasDiagramWarning: Boolean(q.hasDiagramWarning),
      adminMessage: q.adminMessage,
      generationMeta: q.generationMeta,
      updatedAt: now,
    };
  });

  const counters = computePaperCounters(normalizedQuestions);

  const metaData: PlainObject = {
    schemaVersion: 2,
    status: input.status ?? 'draft',
    title: input.title,
    subject: input.subject ?? 'mixed',
    chapter: input.chapter ?? '',
    difficulty: input.difficulty ?? 'mixed',
    tags: input.tags ?? [],
    questionCount: counters.questionCount,
    solvedCount: counters.solvedCount,
    keyConflictCount: counters.keyConflictCount,
    defaultDurationMin: input.defaultDurationMin ?? null,
    markingScheme: input.markingScheme ?? DEFAULT_MARKING_SCHEME,
    sourceMeta: input.sourceMeta ?? null,
    legacyQuestionsPresent: false,
    createdAt: new Date(now),
    updatedAt: new Date(now),
  };

  const ops: BatchWriteOp[] = [{ type: 'set', path: `quizzes/${quizId}`, data: metaData }];
  for (const q of normalizedQuestions) {
    ops.push({
      type: 'set',
      path: `quizzes/${quizId}/questions/${q.id}`,
      data: stripTransientQuestionFields(q),
    });
  }

  await commitBatch(config, ops);

  return {
    quizId,
    meta: mapPaperMeta({ id: quizId, path: `quizzes/${quizId}`, data: { ...metaData, createdAt: now, updatedAt: now } }),
  };
}

export function stripTransientQuestionFields(q: Partial<QuestionRecord>): PlainObject {
  const clean: PlainObject = { ...q };
  delete clean.pendingReportsCount;
  delete clean.id;
  return clean;
}

export async function replacePaperQuestions(
  config: FirestoreConfig,
  quizId: string,
  incomingQuestions: Array<Partial<QuestionRecord> & { question: string; options: QuestionRecord['options'] }>,
): Promise<{ questionCount: number; solvedCount: number; keyConflictCount: number }> {
  const now = new Date().toISOString();
  const existingDocs = await listAllInCollection(config, `quizzes/${quizId}/questions`, {
    pageSize: 200,
  });

  const normalized: QuestionRecord[] = incomingQuestions.map((q, idx) => {
    const id = q.id || formatQuestionId(idx);
    const solution = q.solution?.trim() ? q.solution : '*Solution pending generation*';
    const solutionStatus: SolutionStatus =
      q.solutionStatus ?? (isSolvedSolution(solution) ? 'generated' : 'pending');
    return {
      id,
      order: idx,
      question: q.question,
      options: q.options,
      correctOption: q.correctOption ?? null,
      extractedAnswerKey: q.extractedAnswerKey ?? null,
      keyConflict: Boolean(q.keyConflict),
      solution,
      solutionStatus,
      hasDiagramWarning: Boolean(q.hasDiagramWarning),
      adminMessage: q.adminMessage,
      generationMeta: q.generationMeta,
      updatedAt: now,
    };
  });

  const nextIds = new Set(normalized.map(q => q.id));
  const ops: BatchWriteOp[] = [];

  for (const oldDoc of existingDocs) {
    if (!nextIds.has(oldDoc.id)) {
      ops.push({ type: 'delete', path: `quizzes/${quizId}/questions/${oldDoc.id}` });
    }
  }
  for (const q of normalized) {
    ops.push({
      type: 'set',
      path: `quizzes/${quizId}/questions/${q.id}`,
      data: stripTransientQuestionFields(q),
    });
  }

  const counters = computePaperCounters(normalized);
  ops.push({
    type: 'patch',
    path: `quizzes/${quizId}`,
    data: {
      schemaVersion: 2,
      questionCount: counters.questionCount,
      solvedCount: counters.solvedCount,
      keyConflictCount: counters.keyConflictCount,
      updatedAt: new Date(now),
    },
  });

  await commitBatch(config, ops);
  return counters;
}

export async function updateSingleQuestion(
  config: FirestoreConfig,
  quizId: string,
  questionId: string,
  updates: PlainObject,
): Promise<QuestionRecord | null> {
  const docRef = `quizzes/${quizId}/questions/${questionId}`;
  const existing = await getDocument(config, docRef);
  if (!existing) {
    // Support legacy v1 papers transparently on single-question updates by upgrading cleanly first
    const paper = await getPaperWithQuestions(config, quizId, { includeDrafts: true, readMode: 'dual' });
    if (!paper) return null;
    const matchIdx = paper.questions.findIndex(q => q.id === questionId);
    if (matchIdx === -1) return null;
    const merged: QuestionRecord = {
      ...paper.questions[matchIdx],
      ...(updates as Partial<QuestionRecord>),
      updatedAt: new Date().toISOString(),
    };
    const nextList = [...paper.questions];
    nextList[matchIdx] = merged;
    await replacePaperQuestions(config, quizId, nextList);
    return merged;
  }

  const cleanUpdates = stripTransientQuestionFields(updates as Partial<QuestionRecord>);
  cleanUpdates.updatedAt = new Date().toISOString();
  if (cleanUpdates.adminMessage === null) {
    cleanUpdates.adminMessage = '';
  }

  await patchDocument(config, docRef, cleanUpdates);

  // Recompute metadata counters safely
  const allQuestions = await listAllInCollection(config, `quizzes/${quizId}/questions`, {
    pageSize: 200,
  });
  const mapped = allQuestions.map((d, i) => mapQuestionRecord(d.data, d.id, i));
  const counters = computePaperCounters(mapped);
  await patchDocument(config, `quizzes/${quizId}`, {
    questionCount: counters.questionCount,
    solvedCount: counters.solvedCount,
    keyConflictCount: counters.keyConflictCount,
    updatedAt: new Date(),
  });

  const refreshed = await getDocument(config, docRef);
  return refreshed ? mapQuestionRecord(refreshed.data, refreshed.id, 0) : null;
}

/**
 * Idempotent cascading delete:
 * 1. Mark parent status='deleting' so public traffic immediately stops seeing it.
 * 2. Delete all subcollection question documents in <=400-op batches.
 * 3. Delete all matching report documents in <=400-op batches.
 * 4. Delete parent quiz document.
 */
export async function deletePaperCascade(
  config: FirestoreConfig,
  quizId: string,
): Promise<{ deletedQuestions: number; deletedReports: number }> {
  const existing = await getDocument(config, `quizzes/${quizId}`);
  if (!existing) {
    return { deletedQuestions: 0, deletedReports: 0 };
  }

  // Step 1: Soft-hide immediately
  await patchDocument(config, `quizzes/${quizId}`, {
    status: 'deleting',
    updatedAt: new Date(),
  });

  // Step 2: Delete child question documents
  const questionDocs = await listAllInCollection(config, `quizzes/${quizId}/questions`, {
    pageSize: 200,
  });
  if (questionDocs.length > 0) {
    await commitBatch(
      config,
      questionDocs.map(d => ({ type: 'delete', path: `quizzes/${quizId}/questions/${d.id}` })),
    );
  }

  // Step 3: Delete orphaned report documents
  const reportDocs = await runQuery(config, '', {
    collectionId: 'reports',
    filters: [{ field: 'quizId', op: 'EQUAL', value: quizId }],
    selectFields: ['quizId'],
    limit: 2000,
  });
  if (reportDocs.length > 0) {
    await commitBatch(
      config,
      reportDocs.map(d => ({ type: 'delete', path: `reports/${d.id}` })),
    );
  }

  // Step 4: Delete parent metadata document
  await deleteDocument(config, `quizzes/${quizId}`);

  return {
    deletedQuestions: questionDocs.length,
    deletedReports: reportDocs.length,
  };
}

export function mapReportRecord(doc: DecodedDoc): ReportRecord {
  const d = doc.data;
  const status: ReportStatus =
    d.status === 'resolved' || d.status === 'dismissed' || d.status === 'pending'
      ? d.status
      : 'pending';
  const rawSnap = (d.questionSnapshot as Record<string, unknown> | undefined) ?? {};
  const rawOpts = (rawSnap.options as Record<string, unknown> | undefined) ?? {};

  return {
    id: doc.id,
    quizId: typeof d.quizId === 'string' ? d.quizId : '',
    quizTitle: typeof d.quizTitle === 'string' ? d.quizTitle : 'Untitled Paper',
    questionId: typeof d.questionId === 'string' ? d.questionId : '',
    questionOrder:
      typeof d.questionOrder === 'number'
        ? d.questionOrder
        : typeof d.questionIndex === 'number'
          ? d.questionIndex
          : 0,
    questionSnapshot: {
      question:
        typeof rawSnap.question === 'string'
          ? rawSnap.question
          : typeof d.questionText === 'string'
            ? d.questionText
            : '',
      options: {
        A: typeof rawOpts.A === 'string' ? rawOpts.A : '',
        B: typeof rawOpts.B === 'string' ? rawOpts.B : '',
        C: typeof rawOpts.C === 'string' ? rawOpts.C : '',
        D: typeof rawOpts.D === 'string' ? rawOpts.D : '',
      },
      correctOption: asOptionKey(rawSnap.correctOption),
      solution: typeof rawSnap.solution === 'string' ? rawSnap.solution : '',
    },
    reason: typeof d.reason === 'string' ? d.reason : '',
    status,
    resolutionNote: typeof d.resolutionNote === 'string' ? d.resolutionNote : undefined,
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date(0).toISOString(),
    resolvedAt: typeof d.resolvedAt === 'string' ? d.resolvedAt : undefined,
  };
}
