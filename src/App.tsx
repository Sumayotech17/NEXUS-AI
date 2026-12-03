/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './frontend/contexts/AuthContext';
import { ToastProvider } from './frontend/contexts/ToastContext';
import { DashboardLayout } from './frontend/components/layout/DashboardLayout';
import { LandingPage } from './frontend/pages/LandingPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './frontend/pages/AuthPages';
import { DashboardPage } from './frontend/pages/DashboardPage';
import { AiTutorPage } from './frontend/pages/AiTutorPage';
import { SmartNotesPage } from './frontend/pages/SmartNotesPage';
import { SummarizerPage } from './frontend/pages/SummarizerPage';
import { QuizzesPage } from './frontend/pages/QuizzesPage';
import { FlashcardsPage } from './frontend/pages/FlashcardsPage';
import { AnalyticsPage } from './frontend/pages/AnalyticsPage';
import { SettingsPage } from './frontend/pages/SettingsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090E] text-slate-200 flex items-center justify-center gap-2.5 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
        <span>Loading NEXUS AI workspace...</span>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <RegisterPage />
                </PublicOnlyRoute>
              }
            />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/tutor" element={<AiTutorPage />} />
              <Route path="/notes" element={<SmartNotesPage />} />
              <Route path="/summarizer" element={<SummarizerPage />} />
              <Route path="/quizzes" element={<QuizzesPage />} />
              <Route path="/flashcards" element={<FlashcardsPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
