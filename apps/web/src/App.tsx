import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { GlassFilterDefs } from "./design/GlassFilterDefs.js";
import { NavBar } from "./design/NavBar.js";
import {
  ForgotPasswordPage,
  JoinOrgPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "./features/auth/AuthPages.js";
import { CandidateDetailPage } from "./features/candidates/CandidateDetailPage.js";
import { JobRankingPage } from "./features/candidates/JobRankingPage.js";
import { ComparePage } from "./features/compare/ComparePage.js";
import { JobEditorPage } from "./features/jobs/JobEditorPage.js";
import { JobsListPage } from "./features/jobs/JobsListPage.js";
import { LandingPage } from "./features/landing/LandingPage.js";
import { SettingsPage } from "./features/settings/SettingsPage.js";
import { useSession } from "./lib/queries.js";

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { data: session, isLoading } = useSession();

  if (isLoading) {
    return (
      <div className="pt-28 pb-20 px-4 sm:px-6 max-w-[1140px] mx-auto">
        <div className="h-52 surface-card rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <GlassFilterDefs />
      <NavBar />
      <main>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/join/:code" element={<JoinOrgPage />} />

          <Route
            path="/verify-email"
            element={
              <ProtectedRoute>
                <VerifyEmailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/jobs"
            element={
              <ProtectedRoute>
                <JobsListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/jobs/new"
            element={
              <ProtectedRoute>
                <JobEditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/jobs/:id"
            element={
              <ProtectedRoute>
                <JobRankingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/jobs/:id/edit"
            element={
              <ProtectedRoute>
                <JobEditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/jobs/:id/candidates/:cid"
            element={
              <ProtectedRoute>
                <CandidateDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/jobs/:id/compare"
            element={
              <ProtectedRoute>
                <ComparePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
