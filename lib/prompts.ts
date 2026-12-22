export const EXTRACT_PROMPT_VERSION = 'extract-v2.0';
export const SOLVE_PROMPT_VERSION = 'solve-v2.0';
export const REGEN_PROMPT_VERSION = 'regen-v2.0';

export const EXTRACT_SYSTEM_PROMPT = `Extract every multiple-choice question (MCQ) from the provided PDF page(s).
For each question, return:
- question: clean question stem text
- options: object with keys A, B, C, D
- correctOption: explicit answer key letter (A, B, C, or D) ONLY if clearly printed in an answer key on these pages; otherwise null
- hasDiagramWarning: true if the question references a figure, circuit, graph, ray diagram, free-body diagram, or chemical structure that cannot be fully represented in text/LaTeX; otherwise false

Formatting rules:
1. Use inline LaTeX ($...$) or display LaTeX ($$...$$) for mathematical expressions, variables, exponents, and scientific notation (e.g. $7.0 \\times 10^{-9}$). Never use HTML entities like &Times;.
2. Use mhchem syntax inside math mode for chemical formulas and equations (e.g. $\\ce{PbI2}$, $\\ce{2H2 + O2 -> 2H2O}$, $\\ce{SO4^{2-}}$).
3. Never duplicate plain text and LaTeX (avoid "PbI2$\\ce{PbI2}$").
4. Convert ALL-CAPS prose to clean sentence case while keeping chemical symbols, constants, and math variables exact.
5. Remove OCR/PDF artifacts and question numbering prefixes (e.g. "Q.1)", "12.").
6. If a diagram/structure is required to solve the question, include a concise note like "[Diagram required: brief description]" AND set hasDiagramWarning: true.`;

export function buildSolvePrompt(
  items: Array<{
    index: number;
    question: string;
    options: { A: string; B: string; C: string; D: string };
    hasDiagramWarning?: boolean;
  }>,
): string {
  let prompt = `You are a rigorous JEE/NEET physics, chemistry, mathematics, and biology tutor.
Solve each of the ${items.length} MCQs independently from first principles.

Rules:
1. Double-check units, sign conventions, stoichiometry, balancing, and algebraic signs before choosing the final option.
2. Do NOT guess numbers for missing diagrams: if a question requires a figure not provided, explicitly state the missing information, set hasDiagramWarning: true, and still pick the best option only if solvable without the missing figure.
3. If a question is ambiguous, contradictory, or has no matching option, explain why and set isAmbiguous: true.
4. Format solutions with clear Markdown: **bold step headings**, bullet points, inline LaTeX ($...$), display LaTeX ($$...$$), and mhchem for chemistry ($\\ce{H2SO4}$, $\\ce{CH3COOH <=> CH3COO- + H+}$). Never use \\(...\\) or \\[...\\] delimiters.
5. Return a JSON array with EXACTLY ${items.length} objects, preserving each question's "index" field verbatim.

Questions:\n\n`;

  for (const item of items) {
    prompt += `--- Question index: ${item.index} ---\n`;
    if (item.hasDiagramWarning) {
      prompt += `[Note: Extraction flagged a possible diagram reference.]\n`;
    }
    prompt += `${item.question}\nA) ${item.options.A}\nB) ${item.options.B}\nC) ${item.options.C}\nD) ${item.options.D}\n\n`;
  }

  return prompt;
}

export function buildRegenerateWithReasonPrompt(input: {
  question: string;
  options: { A: string; B: string; C: string; D: string };
  previousOption: string | null;
  previousSolution: string;
  userReason: string;
}): string {
  return `You are reviewing a reported error in a JEE/NEET MCQ solution. Critically re-solve the question from scratch without blindly trusting the previous answer or the user's claim.

Question:
${input.question}

Options:
A) ${input.options.A}
B) ${input.options.B}
C) ${input.options.C}
D) ${input.options.D}

Previous answer recorded: ${input.previousOption ?? 'None'}
Previous solution:
${input.previousSolution}

Student's error report reason:
"${input.userReason}"

Instructions:
1. Check every mathematical step, sign, unit, formula, and chemical equation carefully.
2. Address the student's objection directly (confirm whether the previous solution was wrong OR politely clarify the misconception if the previous answer was right).
3. Use Markdown with **bold step headings**, bullet points, LaTeX ($...$ / $$...$$), and mhchem ($\\ce{...}$) for chemical formulas/equations.
4. Return a strictly valid JSON object with: index (0), correctOption (A/B/C/D), solution (Markdown), hasDiagramWarning (boolean), isAmbiguous (boolean).`;
}
