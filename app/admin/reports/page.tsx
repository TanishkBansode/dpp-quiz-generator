'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, AlertCircle, Calendar, MessageSquare, ExternalLink, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

interface Report {
  id: string;
  quizId: string;
  questionIndex: number;
  questionText: string;
  reason: string;
  status: string;
  createdAt: string;
}

export default function AdminReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const session = localStorage.getItem('admin_session');
    const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'admin123';
    
    if (session === adminPassword) {
      setIsAuthorized(true);
      fetchReports(session);
    } else {
      router.push('/admin');
    }
  }, [router]);

  const fetchReports = async (password: string) => {
    try {
      const res = await fetch('/api/admin/reports', {
        headers: {
          'Authorization': `Bearer ${password}`
        }
      });
      
      if (!res.ok) {
        throw new Error('Failed to fetch reports');
      }
      
      const data = await res.json();
      setReports(data.reports || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthorized) return null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 selection:bg-indigo-500/30 p-6 md:p-12 relative">
      <div className="absolute inset-0 z-0 opacity-[0.03] bg-grid-slate-100 pointer-events-none" />
      
      <div className="relative z-10 max-w-5xl mx-auto space-y-10">
        <div className="flex items-center justify-between">
          <Link href="/admin" className="text-slate-400 hover:text-white flex items-center text-sm font-medium transition-colors">
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Admin
          </Link>
          <div className="bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-semibold px-4 py-1.5 rounded-full uppercase tracking-wider flex items-center">
            <AlertCircle className="w-3.5 h-3.5 mr-1.5" />
            Flagged Questions
          </div>
        </div>

        <div className="space-y-4">
          <h1 className="text-4xl font-bold tracking-tight">Question Reports</h1>
          <p className="text-slate-400">Review feedback and reported errors from your users.</p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
            <p className="text-slate-500 animate-pulse">Loading reports...</p>
          </div>
        ) : error ? (
          <div className="bg-red-500/10 border border-red-500/20 p-6 rounded-2xl text-red-400 flex items-center space-x-3">
            <AlertCircle className="w-6 h-6" />
            <span>{error}</span>
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-24 bg-white/[0.02] border border-white/5 rounded-3xl backdrop-blur-sm">
            <Sparkles className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-slate-300">No reports found</h3>
            <p className="text-slate-500 mt-2">Everything looks good! No questions have been flagged yet.</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {reports.map((report) => (
              <motion.div
                key={report.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 md:p-8 hover:bg-white/[0.04] transition-all group relative overflow-hidden"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                  <div className="space-y-4 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="bg-indigo-500/10 text-indigo-400 text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-tighter border border-indigo-500/20">
                        Quiz ID: {report.quizId.substring(0, 8)}...
                      </span>
                      <span className="flex items-center text-slate-500 text-xs font-medium">
                        <Calendar className="w-3.5 h-3.5 mr-1.5 opacity-60" />
                        {new Date(report.createdAt).toLocaleDateString()} {new Date(report.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-slate-400 text-sm font-medium uppercase tracking-widest flex items-center">
                        <MessageSquare className="w-4 h-4 mr-2 opacity-50" />
                        User Reason
                      </h3>
                      <p className="text-white text-lg font-medium leading-relaxed italic">"{report.reason}"</p>
                    </div>

                    <div className="p-5 bg-black/40 rounded-2xl border border-white/5 space-y-2">
                      <h4 className="text-slate-500 text-[10px] font-bold uppercase tracking-tighter">Question Text Context</h4>
                      <div className="text-slate-300 text-sm leading-relaxed max-h-32 overflow-y-auto pr-2 custom-scrollbar">
                         <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                            {report.questionText}
                          </ReactMarkdown>
                      </div>
                    </div>
                  </div>

                  <Link 
                    href={`/quiz/${report.quizId}`}
                    target="_blank"
                    className="flex items-center justify-center p-4 rounded-2xl bg-white/5 border border-white/10 text-indigo-400 hover:bg-indigo-500/10 hover:border-indigo-500/30 transition-all shrink-0 group"
                  >
                    <div className="flex flex-col items-center">
                      <ExternalLink className="w-6 h-6 mb-2" />
                      <span className="text-xs font-bold uppercase tracking-wider">View Quiz</span>
                    </div>
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
