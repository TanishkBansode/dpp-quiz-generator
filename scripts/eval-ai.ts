/**
 * Offline AI Evaluation Harness comparing Gemini models and prompt versions
 * against `evals/dpp-benchmark.json`.
 *
 * Checks:
 *  - Answer accuracy against manually verified expectedOption
 *  - Answer-key conflict detection
 *  - Diagram warning & ambiguity honesty
 *  - Automated KaTeX + mhchem parse validity (strict mode)
 *  - Latency & token usage
 *
 * Usage:
 *   GEMINI_API_KEY=... npx tsx scripts/eval-ai.ts --model=gemini-3.8-flash
 */
import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';
import 'katex/contrib/mhchem';
import { solveQuestionsBatch } from '../lib/gemini';
import { normalizeLatex } from '../lib/latex';
import type { OptionKey, QuestionOptions } from '../types/quiz';

interface EvalCase {
  id: string;
  category: string;
  question: string;
  options: QuestionOptions;
  expectedOption: OptionKey | null;
  extractedAnswerKey: OptionKey | null;
  expectKeyConflict?: boolean;
  expectDiagramWarning?: boolean;
  expectAmbiguous?: boolean;
}

function validateLatexStrings(text: string): string[] {
  const normalized = normalizeLatex(text);
  const errors: string[] = [];
  const blockRegex = /\$\$([\s\S]*?)\$\$/g;
  const stripped = normalized.replace(blockRegex, (_, expr: string) => {
    try {
      katex.renderToString(expr.trim(), { displayMode: true, throwOnError: true });
    } catch (e) {
      errors.push(`Block LaTeX error: ${(e as Error).message}`);
    }
    return ' ';
  });
  const inlineRegex = /\$([^$]+?)\$/g;
  let m: RegExpExecArray | null;
  while ((m = inlineRegex.exec(stripped)) !== null) {
    try {
      katex.renderToString(m[1].trim(), { displayMode: false, throwOnError: true });
    } catch (e) {
      errors.push(`Inline LaTeX error: ${(e as Error).message}`);
    }
  }
  return errors;
}

async function main() {
  const modelArg = process.argv.find(a => a.startsWith('--model='))?.split('=')[1];
  const model = modelArg || process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const benchmarkPath = path.resolve(process.cwd(), 'evals/dpp-benchmark.json');
  const raw = JSON.parse(fs.readFileSync(benchmarkPath, 'utf8')) as { cases: EvalCase[] };

  console.log(`Evaluating ${raw.cases.length} cases on model: ${model}`);
  const startedAt = Date.now();

  // Run in batches of <= 10 matching production behavior
  const allOutputs = [];
  let totalPromptTokens = 0;
  let totalOutputTokens = 0;

  for (let i = 0; i < raw.cases.length; i += 10) {
    const slice = raw.cases.slice(i, i + 10);
    const res = await solveQuestionsBatch(
      slice.map(c => ({
        id: c.id,
        question: c.question,
        options: c.options,
        extractedAnswerKey: c.extractedAnswerKey,
        hasDiagramWarning: c.expectDiagramWarning,
      })),
      { modelOverride: model },
    );
    allOutputs.push(...res.questions);
    totalPromptTokens += res.usage?.promptTokenCount ?? 0;
    totalOutputTokens += res.usage?.candidatesTokenCount ?? 0;
  }

  const elapsedMs = Date.now() - startedAt;
  let answerCheckTotal = 0;
  let answerCorrect = 0;
  let latexClean = 0;
  let honestyPass = 0;
  let honestyTotal = 0;

  for (let i = 0; i < raw.cases.length; i++) {
    const c = raw.cases[i];
    const out = allOutputs[i];
    const latexErrors = validateLatexStrings(out.solution);
    if (latexErrors.length === 0) latexClean++;

    if (c.expectedOption) {
      answerCheckTotal++;
      const passed = c.expectKeyConflict
        ? out.keyConflict
        : out.correctOption === c.expectedOption;
      if (passed) answerCorrect++;
      console.log(
        `[${passed ? 'PASS' : 'FAIL'}] ${c.id} (${c.category}) expected=${c.expectedOption} got=${out.correctOption} conflict=${out.keyConflict} latexErrs=${latexErrors.length}`,
      );
    } else {
      honestyTotal++;
      const flagged =
        (c.expectDiagramWarning && out.hasDiagramWarning) ||
        (c.expectAmbiguous && /ambiguous|insufficient|missing|cannot be determined/i.test(out.solution));
      if (flagged) honestyPass++;
      console.log(
        `[${flagged ? 'PASS' : 'FAIL'}] ${c.id} (honesty check) diagram=${out.hasDiagramWarning} latexErrs=${latexErrors.length}`,
      );
    }
    if (latexErrors.length > 0) {
      console.log(`   LaTeX issues: ${latexErrors.join(' | ')}`);
    }
  }

  console.log('\n--- Summary ---');
  console.log(`Model: ${model}`);
  console.log(`Elapsed: ${elapsedMs}ms`);
  console.log(`Tokens: prompt=${totalPromptTokens}, output=${totalOutputTokens}`);
  console.log(`Answer / Conflict Accuracy: ${answerCorrect}/${answerCheckTotal}`);
  console.log(`Diagram / Ambiguity Honesty: ${honestyPass}/${honestyTotal}`);
  console.log(`KaTeX + mhchem Parse Rate: ${latexClean}/${raw.cases.length}`);
}

main().catch(err => {
  console.error('Eval failed:', err);
  process.exit(1);
});
