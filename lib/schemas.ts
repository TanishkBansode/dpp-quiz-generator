import { z } from 'zod';

export const OptionKeySchema = z.enum(['A', 'B', 'C', 'D']);
export const SubjectSchema = z.enum(['physics', 'chemistry', 'math', 'biology', 'mixed']);
export const DifficultySchema = z.enum(['easy', 'medium', 'hard', 'mixed']);
export const PaperStatusSchema = z.enum(['draft', 'published']);
export const SolutionStatusSchema = z.enum(['pending', 'generated', 'edited', 'error']);
export const ReportStatusSchema = z.enum(['pending', 'resolved', 'dismissed']);

export const MarkingSchemeSchema = z.object({
  correct: z.number().min(0).max(20),
  incorrect: z.number().min(-20).max(0),
  unanswered: z.number().min(-5).max(5),
});

export const QuestionOptionsSchema = z.object({
  A: z.string().min(1).max(4000),
  B: z.string().min(1).max(4000),
  C: z.string().min(1).max(4000),
  D: z.string().min(1).max(4000),
});

export const GenerationMetaSchema = z.object({
  model: z.string().min(1).max(100),
  promptVersion: z.string().min(1).max(60),
  generatedAt: z.string().min(1).max(60),
  inputKeyProvided: z.boolean(),
});

export const QuestionInputSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  order: z.number().int().min(0).max(1000).optional(),
  question: z.string().min(1).max(12000),
  options: QuestionOptionsSchema,
  correctOption: OptionKeySchema.nullable().optional(),
  extractedAnswerKey: OptionKeySchema.nullable().optional(),
  keyConflict: z.boolean().optional(),
  solution: z.string().max(25000).optional(),
  solutionStatus: SolutionStatusSchema.optional(),
  hasDiagramWarning: z.boolean().optional(),
  adminMessage: z.string().max(2000).optional(),
  generationMeta: GenerationMetaSchema.optional(),
});

export const LoginSchema = z.object({
  password: z.string().min(1).max(256),
});

export const SaveQuizSchema = z.object({
  title: z.string().trim().min(1).max(160),
  status: PaperStatusSchema.optional(),
  subject: SubjectSchema.optional(),
  chapter: z.string().trim().max(120).optional(),
  difficulty: DifficultySchema.optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  defaultDurationMin: z.number().int().min(1).max(360).optional(),
  markingScheme: MarkingSchemeSchema.optional(),
  sourceMeta: z
    .object({
      fileName: z.string().max(255),
      pageCount: z.number().int().min(1).max(1000).optional(),
      ingestionMethod: z.enum(['pdf-chunks', 'legacy']),
    })
    .optional(),
  questions: z.array(QuestionInputSchema).min(1).max(400),
});

export const PatchQuizMetaSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    status: PaperStatusSchema.optional(),
    subject: SubjectSchema.optional(),
    chapter: z.string().trim().max(120).optional(),
    difficulty: DifficultySchema.optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
    defaultDurationMin: z.number().int().min(1).max(360).nullable().optional(),
    markingScheme: MarkingSchemeSchema.optional(),
    questions: z.array(QuestionInputSchema).min(1).max(400).optional(),
  })
  .refine(data => Object.values(data).some(v => v !== undefined), {
    message: 'At least one field must be provided to update.',
  });

export const PatchQuestionSchema = z
  .object({
    question: z.string().min(1).max(12000).optional(),
    options: QuestionOptionsSchema.optional(),
    correctOption: OptionKeySchema.nullable().optional(),
    extractedAnswerKey: OptionKeySchema.nullable().optional(),
    keyConflict: z.boolean().optional(),
    solution: z.string().max(25000).optional(),
    solutionStatus: SolutionStatusSchema.optional(),
    hasDiagramWarning: z.boolean().optional(),
    adminMessage: z.string().max(2000).nullable().optional(),
    generationMeta: GenerationMetaSchema.optional(),
  })
  .refine(data => Object.values(data).some(v => v !== undefined), {
    message: 'At least one question field must be provided.',
  });

export const FlagQuestionSchema = z.object({
  quizId: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
  questionId: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/).optional(),
  questionIndex: z.number().int().min(0).max(1000),
  reason: z.string().trim().min(3).max(1000),
});

export const ResolveReportSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('regenerate'),
    previewOnly: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('manual'),
    correctOption: OptionKeySchema,
    solution: z.string().trim().min(1).max(25000),
    resolutionNote: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal('dismiss'),
    resolutionNote: z.string().trim().max(1000).optional(),
  }),
]);

export const SolveRequestSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
        question: z.string().min(1).max(12000),
        options: QuestionOptionsSchema,
        correctOption: OptionKeySchema.nullable().optional(),
        extractedAnswerKey: OptionKeySchema.nullable().optional(),
        hasDiagramWarning: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(10),
});

export const GeminiExtractItemSchema = z.object({
  question: z.string().min(1),
  options: QuestionOptionsSchema,
  correctOption: OptionKeySchema.nullable().optional(),
  hasDiagramWarning: z.boolean().optional(),
});

export const GeminiSolveItemSchema = z.object({
  index: z.number().int().min(0),
  solution: z.string().min(1),
  correctOption: OptionKeySchema,
  hasDiagramWarning: z.boolean().optional(),
  isAmbiguous: z.boolean().optional(),
});
