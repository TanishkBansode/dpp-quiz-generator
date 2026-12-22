/**
 * Normalizes LLM-generated LaTeX delimiters so remark-math + rehype-katex
 * render them reliably, while leaving fenced code blocks, inline code spans,
 * and escaped dollar signs untouched.
 *
 * Converts:
 *   \[ ... \]  ->  \n$$\n...\n$$\n
 *   \( ... \)  ->  $...$
 */
export function normalizeLatex(input: string): string {
  if (!input) return '';

  const len = input.length;
  let out = '';
  let i = 0;

  while (i < len) {
    // 1. Preserve fenced code blocks (```...```)
    if (input.startsWith('```', i)) {
      const end = input.indexOf('```', i + 3);
      if (end !== -1) {
        out += input.slice(i, end + 3);
        i = end + 3;
        continue;
      }
    }

    // 2. Preserve inline code spans (`...`)
    if (input[i] === '`') {
      let tickCount = 0;
      while (i + tickCount < len && input[i + tickCount] === '`') tickCount++;
      const fence = '`'.repeat(tickCount);
      const end = input.indexOf(fence, i + tickCount);
      if (end !== -1) {
        out += input.slice(i, end + tickCount);
        i = end + tickCount;
        continue;
      }
    }

    // 3. Preserve escaped delimiters (\\[, \\()
    if (input[i] === '\\' && input[i + 1] === '\\') {
      out += '\\\\';
      i += 2;
      continue;
    }

    // 4. Convert \[ ... \] -> block $$ ... $$
    if (input[i] === '\\' && input[i + 1] === '[') {
      const end = findClosingDelimiter(input, i + 2, '\\]');
      if (end !== -1) {
        const inner = input.slice(i + 2, end).trim();
        out += `\n$$\n${inner}\n$$\n`;
        i = end + 2;
        continue;
      }
    }

    // 5. Convert \( ... \) -> inline $ ... $
    if (input[i] === '\\' && input[i + 1] === '(') {
      const end = findClosingDelimiter(input, i + 2, '\\)');
      if (end !== -1) {
        const inner = input.slice(i + 2, end).trim();
        out += `$${inner}$`;
        i = end + 2;
        continue;
      }
    }

    out += input[i];
    i++;
  }

  return out;
}

function findClosingDelimiter(text: string, start: number, closing: string): number {
  let idx = start;
  while (idx < text.length) {
    if (text[idx] === '\\' && text[idx + 1] === '\\') {
      idx += 2;
      continue;
    }
    if (text.startsWith(closing, idx)) {
      return idx;
    }
    idx++;
  }
  return -1;
}
