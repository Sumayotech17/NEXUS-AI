import React, { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Clock, Flame, TrendingUp } from 'lucide-react';
import { apiRequest } from '../services/api';
import { AnalyticsOverview } from '../types';
import { DashboardSkeleton } from '../components/ui/Skeleton';

export function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly');

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await apiRequest<AnalyticsOverview>('/api/analytics/overview');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  if (loading) return <DashboardSkeleton />;

  const stats = data?.stats;
  const activitySeries = range === 'weekly' ? data?.weeklyActivity || [] : data?.monthlyActivity || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Progress Analytics
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track study consistency, quiz accuracy, and mastery milestones over time.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#111118] border border-slate-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => setRange('weekly')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              range === 'weekly' ? 'bg-violet-600 text-white' : 'text-slate-500'
            }`}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => setRange('monthly')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              range === 'monthly' ? 'bg-violet-600 text-white' : 'text-slate-500'
            }`}
          >
            Last 30 Days
          </button>
        </div>
      </div>

      {/* Key Performance Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Learning Streak</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {stats?.streakDays ?? 0} days
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Study Time</span>
            <Clock className="w-4 h-4 text-violet-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {stats?.totalMinutes ?? 0} min
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Average Quiz Score</span>
            <TrendingUp className="w-4 h-4 text-blue-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {stats?.avgQuizScore ?? 0}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Cards Mastered</span>
            <Award className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {stats?.flashcardsMastered ?? 0}/{stats?.flashcardsTotal ?? 0}
          </p>
        </div>
      </div>

      {/* Study Activity Area Chart */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
          {range === 'weekly' ? 'Weekly' : 'Monthly'} Study Time
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          Daily minutes spent across notes, AI tutor, quizzes, and flashcards
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={activitySeries}>
              <defs>
                <linearGradient id="analyticsArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
              <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} unit="m" />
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
                name="Study Minutes"
                stroke="#8B5CF6"
                strokeWidth={2}
                fill="url(#analyticsArea)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quiz Performance + Activity Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
            Quiz Performance Trend
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
            Score percentage across recent assessments
          </p>
          {data?.quizPerformance && data.quizPerformance.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.quizPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#14141D',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '10px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score %"
                    stroke="#3B82F6"
                    strokeWidth={2.5}
                    dot={{ fill: '#8B5CF6', r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Complete a quiz to track your score progression.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
            Time by Study Mode
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
            Distribution of minutes across NEXUS AI modules
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.activityBreakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} unit="m" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#14141D',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="minutes" name="Minutes" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
