'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { BookOpen, Clock, FileQuestion, Loader2, Sparkles, ArrowRight, Upload } from 'lucide-react';

interface QuizMeta {
  id: string;
  title: string;
  createdAt: string;
  questionCount: number;
}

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
      {/* Background Pattern */}
      <div className="fixed inset-0 z-0 opacity-[0.03] bg-grid-slate-100 pointer-events-none" />
      
      {/* Ambient glowing orbs */}
      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-600/20 blur-[120px] pointer-events-none" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-600/20 blur-[120px] pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-6 py-16 space-y-20">
        
        {/* Navigation / Header */}
        <nav className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
              DPP Quiz AI
            </span>
          </div>
        </nav>

        {/* Hero Section */}
        <div className="text-center space-y-6 max-w-3xl mx-auto py-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-sm font-medium"
          >
            <Sparkles className="w-4 h-4" />
            <span>Powered by Gemini 3.1 Flash Lite</span>
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-7xl font-bold tracking-tight"
          >
            Master your daily <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-blue-400">
              practice problems.
            </span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed"
          >
            Instantly convert your PDF assignments into interactive AI-graded quizzes with step-by-step solutions for every question.
          </motion.p>
        </div>

        {/* Quizzes Section */}
        <div className="space-y-8">
          <div className="flex items-center justify-between border-b border-white/10 pb-6">
            <h2 className="text-2xl font-semibold tracking-tight">Available Quizzes</h2>
            <div className="text-sm font-medium text-slate-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
              {quizzes.length} Total
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            </div>
          ) : quizzes.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-24 bg-white/[0.02] border border-white/5 rounded-3xl backdrop-blur-sm"
            >
              <div className="w-20 h-20 rounded-2xl bg-indigo-500/10 flex items-center justify-center mx-auto mb-6 shadow-xl shadow-indigo-500/5">
                <BookOpen className="w-10 h-10 text-indigo-400" />
              </div>
              <h3 className="text-2xl font-semibold mb-2">No quizzes found</h3>
              <p className="text-slate-400 mb-8 max-w-sm mx-auto">Upload a DPP PDF in the admin portal to generate your first AI quiz.</p>
              <Link href="/admin">
                <button className="px-6 py-3 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors">
                  Generate Quiz Now
                </button>
              </Link>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {quizzes.map((quiz, i) => (
                <motion.div
                  key={quiz.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="group"
                >
                  <Link href={`/quiz/${quiz.id}`} className="block h-full">
                    <div className="h-full bg-white/[0.02] border border-white/5 rounded-3xl p-8 hover:bg-white/[0.04] hover:border-white/10 transition-all duration-300 relative overflow-hidden flex flex-col">
                      {/* Glow effect on hover */}
                      <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/0 via-indigo-500/0 to-indigo-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      
                      <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center text-indigo-400 mb-6 group-hover:scale-110 group-hover:bg-indigo-500/20 transition-all duration-300">
                        <BookOpen className="w-7 h-7" />
                      </div>
                      
                      <h3 className="text-xl font-semibold mb-4 leading-snug group-hover:text-indigo-300 transition-colors flex-grow">
                        {quiz.title}
                      </h3>
                      
                      <div className="flex items-center justify-between text-sm text-slate-400 mt-auto pt-6 border-t border-white/5">
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center">
                            <FileQuestion className="w-4 h-4 mr-1.5 text-indigo-400" />
                            {quiz.questionCount} Qs
                          </div>
                          <div className="flex items-center">
                            <Clock className="w-4 h-4 mr-1.5" />
                            {new Date(quiz.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </div>
                        </div>
                        <ArrowRight className="w-5 h-5 text-indigo-500 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
