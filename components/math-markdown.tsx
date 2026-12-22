'use client';

import { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/contrib/mhchem';
import { normalizeLatex } from '@/lib/latex';

interface MathMarkdownProps {
  content: string;
  className?: string;
  prose?: boolean;
}

/**
 * Shared SSR-safe Markdown + KaTeX + mhchem renderer.
 * Normalizes \(...\) and \[...\] delimiters and handles wide display math gracefully.
 */
export function MathMarkdown({ content, className = '', prose = false }: MathMarkdownProps) {
  const normalized = useMemo(() => normalizeLatex(content || ''), [content]);

  const classes = prose
    ? `prose prose-invert max-w-none prose-headings:text-white prose-headings:font-semibold prose-p:text-slate-200 prose-p:leading-relaxed prose-strong:text-indigo-200 prose-li:text-slate-200 prose-li:marker:text-indigo-400 prose-blockquote:border-amber-500/60 prose-blockquote:bg-amber-500/5 prose-blockquote:px-4 prose-blockquote:py-2 prose-blockquote:rounded-r-xl prose-blockquote:text-amber-100 prose-blockquote:not-italic ${className}`
    : className;

  return (
    <div className={`min-w-0 break-words overflow-x-auto ${classes}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { strict: 'ignore', throwOnError: false }]]}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
