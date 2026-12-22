export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type Subject = 'physics' | 'chemistry' | 'math' | 'biology' | 'mixed';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'mixed';
export type PaperStatus = 'draft' | 'published' | 'deleting';
export type SolutionStatus = 'pending' | 'generated' | 'edited' | 'error';
export type ReportStatus = 'pending' | 'resolved' | 'dismissed';

export interface MarkingScheme {
  correct: number;
  incorrect: number;
  unanswered: number;
}

export const DEFAULT_MARKING_SCHEME: MarkingScheme = {
  correct: 4,
  incorrect: -1,
  unanswered: 0,
};

export interface GenerationMeta {
  model: string;
  promptVersion: string;
  generatedAt: string;
  inputKeyProvided: boolean;
}

export interface QuestionOptions {
  A: string;
  B: string;
  C: string;
  D: string;
}

export interface QuestionRecord {
  id: string;
  order: number;
  question: string;
  options: QuestionOptions;
  correctOption: OptionKey | null;
  extractedAnswerKey: OptionKey | null;
  keyConflict: boolean;
  solution: string;
  solutionStatus: SolutionStatus;
  hasDiagramWarning?: boolean;
  adminMessage?: string;
  generationMeta?: GenerationMeta;
  updatedAt?: string;
  /** Transient computed field returned by GET /api/quiz/[id] — never persisted. */
  pendingReportsCount?: number;
}

export interface PaperSourceMeta {
  fileName: string;
  pageCount?: number;
  ingestionMethod: 'pdf-chunks' | 'legacy';
}

export interface PaperMeta {
  id: string;
  schemaVersion: 1 | 2;
  status: PaperStatus;
  title: string;
  subject: Subject;
  chapter?: string;
  difficulty: Difficulty;
  tags: string[];
  questionCount: number;
  solvedCount: number;
  keyConflictCount: number;
  defaultDurationMin?: number;
  markingScheme: MarkingScheme;
  sourceMeta?: PaperSourceMeta;
  legacyQuestionsPresent?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaperDetail extends PaperMeta {
  questions: QuestionRecord[];
}

export interface ReportSnapshot {
  question: string;
  options: QuestionOptions;
  correctOption: OptionKey | null;
  solution: string;
}

export interface ReportRecord {
  id: string;
  quizId: string;
  quizTitle: string;
  questionId: string;
  questionOrder: number;
  questionSnapshot: ReportSnapshot;
  reason: string;
  status: ReportStatus;
  resolutionNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export type PaletteState =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked'
  | 'answered_and_marked';
