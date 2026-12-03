import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BookOpen,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  MessageSquare,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { AnalyticsOverview } from '../types';
import { Modal } from '../components/ui/Modal';
import { DashboardSkeleton } from '../components/ui/Skeleton';

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [logOpen, setLogOpen] = useState(false);
  const [logTopic, setLogTopic] = useState('');
  const [logMinutes, setLogMinutes] = useState(30);
  const [logType, setLogType] = useState<'notes' | 'tutor' | 'quiz' | 'flashcards' | 'summarizer'>('notes');
  const [logging, setLogging] = useState(false);

  const fetchOverview = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest<AnalyticsOverview>('/api/analytics/overview');
      setData(res);
    } catch (err) {
      setError((err as Error).message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const handleLogSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setLogging(true);
    try {
      await apiRequest('/api/analytics/sessions', {
        method: 'POST',
        body: JSON.stringify({
          topic: logTopic.trim() || 'Independent Study',
          durationMinutes: logMinutes,
          activityType: logType,
        }),
      });
      showToast('Study session logged.', 'success');
      setLogOpen(false);
      setLogTopic('');
      await fetchOverview();
    } catch (err) {
      showToast((err as Error).message || 'Could not log session.', 'error');
    } finally {
      setLogging(false);
    }
  };

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300 flex items-center justify-between">
        <span>{error}</span>
        <button
          type="button"
          onClick={() => void fetchOverview()}
          className="px-3.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-white text-xs font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  const stats = data?.stats;

  const kpis = [
    {
      label: 'Total Study Hours',
      value: `${stats?.totalStudyHours ?? 0}h`,
      detail: `${stats?.streakDays ?? 0}-day active streak`,
      icon: Clock,
    },
    {
      label: 'Documents Uploaded',
      value: String(stats?.documentsCount ?? 0),
      detail: `${stats?.summariesCount ?? 0} AI summaries saved`,
      icon: FileText,
    },
    {
      label: 'Quizzes Completed',
      value: String(stats?.quizzesCompleted ?? 0),
      detail: `${stats?.flashcardsMastered ?? 0}/${stats?.flashcardsTotal ?? 0} cards mastered`,
      icon: GraduationCap,
    },
    {
      label: 'Average Quiz Score',
      value: `${stats?.avgQuizScore ?? 0}%`,
      detail: `${stats?.conversationsCount ?? 0} tutor conversations`,
      icon: TrendingUp,
    },
  ];

  const quickActions = [
    { label: 'Ask AI Tutor', desc: 'English & Somali help', to: '/tutor', icon: MessageSquare },
    { label: 'Upload Lecture PDF', desc: 'Extract & organize notes', to: '/notes', icon: BookOpen },
    { label: 'Summarize Material', desc: 'Key concepts & definitions', to: '/summarizer', icon: Sparkles },
    { label: 'Generate Quiz', desc: 'Timed MCQ & True/False', to: '/quizzes', icon: GraduationCap },
    { label: 'Study Flashcards', desc: '3D active recall decks', to: '/flashcards', icon: Layers },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-violet-600 dark:text-violet-300">
            Student Workspace
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user?.name?.split(' ')[0]}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Continue reviewing your notes, drill practice quizzes, or start a bilingual study session.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLogOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-sm font-medium hover:bg-slate-100 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Log Study Time</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/tutor')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Open AI Tutor</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-5"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">{kpi.label}</span>
                <Icon className="w-4 h-4 text-violet-500 dark:text-violet-400" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {kpi.value}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {kpi.detail}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.to}
              type="button"
              onClick={() => navigate(action.to)}
              className="text-left rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] hover:border-violet-500/40 p-4 transition-colors group"
            >
              <Icon className="w-4 h-4 text-violet-500 dark:text-violet-400 mb-2.5" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-violet-500 dark:group-hover:text-violet-300 transition-colors">
                {action.label}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{action.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Charts & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Weekly Study Activity
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Minutes studied across the last 7 days
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/analytics')}
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
            >
              <span>Full Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.weeklyActivity || []}>
                <defs>
                  <linearGradient id="studyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} unit="m" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#14141D',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  name="Minutes"
                  stroke="#8B5CF6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#studyGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            Recent Activity
          </h3>
          {data?.recentActivity && data.recentActivity.length > 0 ? (
            <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {data.recentActivity.slice(0, 6).map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {item.type} · {new Date(item.timestamp).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {item.meta}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No study sessions recorded yet.
              </p>
              <button
                type="button"
                onClick={() => navigate('/notes')}
                className="mt-3 text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
              >
                Upload your first lecture note
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recent Study Materials */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Recent Study Materials
          </h3>
          <button
            type="button"
            onClick={() => navigate('/notes')}
            className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
          >
            Manage all notes
          </button>
        </div>

        {data?.recentDocuments && data.recentDocuments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] text-xs text-slate-500 dark:text-slate-400">
                  <th className="pb-3 font-medium">Document</th>
                  <th className="pb-3 font-medium">Folder</th>
                  <th className="pb-3 font-medium text-right">Words</th>
                  <th className="pb-3 font-medium text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                {data.recentDocuments.map((doc) => (
                  <tr
                    key={doc._id}
                    onClick={() => navigate('/notes')}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                      {doc.title}
                    </td>
                    <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">{doc.folder}</td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {doc.wordCount.toLocaleString()}
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Date(doc.updatedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Upload a PDF or create study notes to access summaries, quizzes, and flashcards.
            </p>
            <button
              type="button"
              onClick={() => navigate('/notes')}
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Study Material</span>
            </button>
          </div>
        )}
      </div>

      {/* Log Study Session Modal */}
      <Modal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title="Log Study Session"
        description="Record offline reading or problem-set work in your learning analytics."
      >
        <form onSubmit={handleLogSession} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Topic or Course
            </label>
            <input
              type="text"
              required
              value={logTopic}
              onChange={(e) => setLogTopic(e.target.value)}
              placeholder="e.g., Organic Chemistry Chapter 6"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/60"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Activity Type
              </label>
              <select
                value={logType}
                onChange={(e) => setLogType(e.target.value as typeof logType)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/60"
              >
                <option value="notes">Reading Notes</option>
                <option value="tutor">Tutor Practice</option>
                <option value="summarizer">Revision Summary</option>
                <option value="quiz">Exam Practice</option>
                <option value="flashcards">Flashcard Drill</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={480}
                value={logMinutes}
                onChange={(e) => setLogMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/60"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setLogOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={logging}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold disabled:opacity-60"
            >
              {logging ? 'Saving...' : 'Save Session'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
