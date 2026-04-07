'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { BookOpen, Clock, FileQuestion, Loader2, ArrowRight } from 'lucide-react';

interface QuizMeta {
  id: string;
  title: string;
  createdAt: string;
  questionCount: number;
}

// Curated color palette for quiz cards
const cardAccents = [
  { from: 'from-violet-500', to: 'to-fuchsia-500', bg: 'bg-violet-500', shadow: 'shadow-violet-500/20', text: 'text-violet-400', ring: 'ring-violet-500/20', glow: 'bg-violet-500/5' },
  { from: 'from-blue-500', to: 'to-cyan-400', bg: 'bg-blue-500', shadow: 'shadow-blue-500/20', text: 'text-blue-400', ring: 'ring-blue-500/20', glow: 'bg-blue-500/5' },
  { from: 'from-emerald-500', to: 'to-teal-400', bg: 'bg-emerald-500', shadow: 'shadow-emerald-500/20', text: 'text-emerald-400', ring: 'ring-emerald-500/20', glow: 'bg-emerald-500/5' },
  { from: 'from-amber-500', to: 'to-orange-400', bg: 'bg-amber-500', shadow: 'shadow-amber-500/20', text: 'text-amber-400', ring: 'ring-amber-500/20', glow: 'bg-amber-500/5' },
  { from: 'from-rose-500', to: 'to-pink-400', bg: 'bg-rose-500', shadow: 'shadow-rose-500/20', text: 'text-rose-400', ring: 'ring-rose-500/20', glow: 'bg-rose-500/5' },
  { from: 'from-indigo-500', to: 'to-blue-400', bg: 'bg-indigo-500', shadow: 'shadow-indigo-500/20', text: 'text-indigo-400', ring: 'ring-indigo-500/20', glow: 'bg-indigo-500/5' },
];

export default function Home() {
  const [quizzes, setQuizzes] = useState<QuizMeta[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/quizzes')
      .then(async res => {
        if (!res.ok) {
          const text = await res.text();
          console.error(`API Error (${res.status}): ${text.substring(0, 100)}`);
          throw new Error(`Failed to fetch quizzes: ${res.status}`);
        }
        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          const text = await res.text();
          console.error(`Expected JSON but got: ${text.substring(0, 100)}`);
          throw new Error('API returned non-JSON response');
        }
        return res.json();
      })
      .then(data => {
        setQuizzes(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Fetch error:', err);
        setLoading(false);
      });
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 selection:bg-indigo-500/30">
      {/* Layered background */}
      <div className="fixed inset-0 z-0 opacity-[0.02] bg-grid-slate-100 pointer-events-none" />
      <div className="fixed top-[-20%] left-[-15%] w-[50%] h-[50%] rounded-full bg-violet-600/15 blur-[150px] pointer-events-none" />
      <div className="fixed bottom-[-15%] right-[-10%] w-[45%] h-[45%] rounded-full bg-blue-600/15 blur-[150px] pointer-events-none" />
      <div className="fixed top-[40%] right-[20%] w-[25%] h-[25%] rounded-full bg-emerald-600/8 blur-[120px] pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-16">

        {/* Minimal Header */}
        <motion.nav
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between mb-14 sm:mb-20"
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shadow-lg shadow-violet-500/25">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-slate-400">
              DPP Papers
            </span>
          </div>
          <div className="text-xs font-semibold text-slate-500 bg-white/5 px-3.5 py-1.5 rounded-full border border-white/5 backdrop-blur-sm">
            {loading ? '...' : `${quizzes.length} papers`}
          </div>
        </motion.nav>

        {/* Section Title */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mb-10 sm:mb-14"
        >
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight">
            Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-blue-400 to-cyan-400">practice papers</span>
          </h1>
          <p className="text-slate-500 text-base sm:text-lg mt-3 max-w-lg">Pick a paper and start solving.</p>
        </motion.div>

        {/* Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-32">
            <Loader2 className="w-10 h-10 text-violet-500 animate-spin" />
            <p className="text-slate-500 text-sm mt-4 font-medium">Loading papers...</p>
          </div>
        ) : quizzes.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-28 bg-white/[0.015] border border-white/5 rounded-3xl backdrop-blur-sm"
          >
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-500/10 to-blue-500/10 flex items-center justify-center mx-auto mb-6 ring-1 ring-white/5">
              <BookOpen className="w-10 h-10 text-violet-400/80" />
            </div>
            <h3 className="text-2xl font-bold mb-2 text-white">No papers yet</h3>
            <p className="text-slate-500 mb-8 max-w-sm mx-auto text-sm leading-relaxed">
              Papers will appear here once they&apos;re uploaded through the admin portal.
            </p>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {quizzes.map((quiz, i) => {
              const accent = cardAccents[i % cardAccents.length];
              return (
                <motion.div
                  key={quiz.id}
                  initial={{ opacity: 0, y: 25 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06, duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
                  className="group"
                >
                  <Link href={`/quiz/${quiz.id}`} className="block h-full">
                    <div className="h-full bg-white/[0.02] border border-white/[0.06] rounded-2xl sm:rounded-3xl p-6 sm:p-8 hover:bg-white/[0.04] hover:border-white/[0.12] transition-all duration-500 relative overflow-hidden flex flex-col">
                      {/* Top accent line */}
                      <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${accent.from} ${accent.to} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

                      {/* Subtle glow on hover */}
                      <div className={`absolute -top-24 -right-24 w-48 h-48 rounded-full ${accent.glow} opacity-0 group-hover:opacity-100 blur-3xl transition-opacity duration-700 pointer-events-none`} />

                      {/* Icon */}
                      <div className={`relative w-12 h-12 rounded-xl bg-white/[0.04] flex items-center justify-center ${accent.text} mb-5 group-hover:scale-110 transition-transform duration-500 ring-1 ${accent.ring}`}>
                        <BookOpen className="w-6 h-6" />
                      </div>

                      {/* Title */}
                      <h3 className="relative text-lg sm:text-xl font-semibold mb-3 leading-snug text-slate-100 group-hover:text-white transition-colors duration-300 flex-grow">
                        {quiz.title}
                      </h3>

                      {/* Meta row */}
                      <div className="relative flex items-center justify-between text-sm text-slate-500 mt-auto pt-5 border-t border-white/[0.04]">
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center">
                            <FileQuestion className={`w-4 h-4 mr-1.5 ${accent.text} opacity-70`} />
                            <span>{quiz.questionCount} Qs</span>
                          </div>
                          <div className="flex items-center">
                            <Clock className="w-4 h-4 mr-1.5 opacity-50" />
                            <span>{new Date(quiz.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                          </div>
                        </div>
                        <ArrowRight className={`w-5 h-5 ${accent.text} opacity-0 -translate-x-3 group-hover:opacity-80 group-hover:translate-x-0 transition-all duration-500`} />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
