import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { ToastProvider } from '@/src/components/ui';
import { AppShell } from '@/src/components/AppShell';
import { LandingPage } from '@/src/pages/LandingPage';
import { AuthPage } from '@/src/pages/AuthPage';
import { OnboardingPage } from '@/src/pages/OnboardingPage';
import { DashboardOverview } from '@/src/pages/DashboardOverview';
import { ResumeStudio } from '@/src/pages/ResumeStudio';
import { ATSIntelligence } from '@/src/pages/ATSIntelligence';
import { InterviewLab } from '@/src/pages/InterviewLab';
import { CodingArena } from '@/src/pages/CodingArena';
import { SkillAssessment } from '@/src/pages/SkillAssessment';
import { CoverLetters } from '@/src/pages/CoverLetters';
import { JobPipeline } from '@/src/pages/JobPipeline';
import { CareerRoadmap } from '@/src/pages/CareerRoadmap';
import { PortfolioBuilder } from '@/src/pages/PortfolioBuilder';
import { CareerCopilot } from '@/src/pages/CareerCopilot';
import { CareerAnalytics } from '@/src/pages/CareerAnalytics';
import { Settings } from '@/src/pages/Settings';
import { useAppStore } from '@/src/store/useAppStore';
import { getAccessToken, IS_REMOTE_BACKEND } from '@/src/lib/api';

const queryClient = new QueryClient();

function RequireAuth({ children }: { children: React.ReactNode }) {
  const currentUserId = useAppStore((s) => s.currentUserId);
  const exists = useAppStore((s) => s.accounts.some((a) => a.id === currentUserId));
  const isHydrating = useAppStore((s) => s.isHydrating);

  if (IS_REMOTE_BACKEND && (isHydrating || (getAccessToken() && !currentUserId))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--text-muted)] text-sm">
        Restoring your workspace…
      </div>
    );
  }

  if (!currentUserId || !exists) {
    return <Navigate to="/auth?mode=login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  const theme = useAppStore((s) => s.theme);
  const hydrateFromBackend = useAppStore((s) => s.hydrateFromBackend);

  useEffect(() => {
    if (IS_REMOTE_BACKEND && getAccessToken()) {
      void hydrateFromBackend();
    }
  }, [hydrateFromBackend]);

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
      if (isDark) root.classList.add('dark');
      else root.classList.remove('dark');
    };
    apply();
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme]);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route
                path="/onboarding"
                element={
                  <RequireAuth>
                    <OnboardingPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/app"
                element={
                  <RequireAuth>
                    <AppShell />
                  </RequireAuth>
                }
              >
                <Route index element={<DashboardOverview />} />
                <Route path="resumes" element={<ResumeStudio />} />
                <Route path="ats" element={<ATSIntelligence />} />
                <Route path="interviews" element={<InterviewLab />} />
                <Route path="coding" element={<CodingArena />} />
                <Route path="assessments" element={<SkillAssessment />} />
                <Route path="cover-letters" element={<CoverLetters />} />
                <Route path="pipeline" element={<JobPipeline />} />
                <Route path="roadmap" element={<CareerRoadmap />} />
                <Route path="portfolio" element={<PortfolioBuilder />} />
                <Route path="copilot" element={<CareerCopilot />} />
                <Route path="analytics" element={<CareerAnalytics />} />
                <Route path="settings" element={<Settings />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
