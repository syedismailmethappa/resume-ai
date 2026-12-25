import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { AnimatedCounter, Button, ScoreRing, Surface } from '@/src/components/ui';
import {
  computeCareerReadiness,
  computeProfileCompletion,
  useAppStore,
} from '@/src/store/useAppStore';
import { formatRelativeTime } from '@/src/lib/utils';

export function DashboardOverview() {
  const {
    accounts,
    currentUserId,
    resumes,
    atsHistory,
    interviewHistory,
    applications,
    roadmap,
    activity,
  } = useAppStore();
  const [showFormula, setShowFormula] = useState(false);

  const user = accounts.find((a) => a.id === currentUserId);
  const firstName = user?.profile.fullName?.split(' ')[0] || 'there';
  const profileCompletion = computeProfileCompletion(user?.profile);
  const readiness = computeCareerReadiness({
    profile: user?.profile,
    resumes,
    atsHistory,
    interviewHistory,
    roadmap,
  });

  const activeApps = applications.filter((a) => a.stage !== 'Rejected' && a.stage !== 'Withdrawn');
  const upcomingInterviews = applications
    .filter((a) => a.interviewDate && a.stage !== 'Rejected' && a.stage !== 'Withdrawn')
    .sort((a, b) => (a.interviewDate || '').localeCompare(b.interviewDate || ''));
  const completedMilestones = roadmap.filter((m) => m.completed).length;
  const latestATS = atsHistory[0];
  const latestInterview = interviewHistory[0];

  const recommendations = [
    resumes.length === 0
      ? { title: 'Create your first resume', detail: 'Start from one of 20 ATS-standard or creative templates.', to: '/app/resumes' }
      : null,
    !latestATS
      ? { title: 'Run an ATS alignment check', detail: 'Compare your resume against a target job description.', to: '/app/ats' }
      : latestATS.overallScore < 80
      ? { title: `Tighten alignment for ${latestATS.jobTitle}`, detail: `${latestATS.missingKeywords.length} job keywords were not detected yet.`, to: '/app/ats' }
      : null,
    !latestInterview
      ? { title: 'Complete your first mock interview', detail: 'Try Interview Lab in English or Tamil with transcript feedback.', to: '/app/interviews' }
      : null,
    activeApps.length === 0
      ? { title: 'Track your target applications', detail: 'Add roles to your Job Pipeline to monitor stages and dates.', to: '/app/pipeline' }
      : null,
    profileCompletion < 100
      ? { title: 'Finish your profile details', detail: `Currently ${profileCompletion}% complete.`, to: '/app/settings' }
      : null,
  ].filter(Boolean) as Array<{ title: string; detail: string; to: string }>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
            {user?.profile.desiredRole
              ? `Working toward ${user.profile.desiredRole}`
              : 'Career Command Center · Calculated from your workspace records'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/app/resumes">
            <Button variant="outline" size="sm">Open Resume Studio</Button>
          </Link>
          <Link to="/app/interviews">
            <Button size="sm">Start Mock Interview</Button>
          </Link>
        </div>
      </div>

      {/* Career Readiness & KPI Strip */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Surface className="lg:col-span-5 p-6">
          <div className="flex items-center gap-6">
            <ScoreRing score={readiness.total} size={108} strokeWidth={9} label="Index" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold">Career readiness overview</h2>
              <p className="mt-1 text-xs text-[#52637A] dark:text-[#CBD5E1] leading-relaxed">
                Composite indicator calculated strictly from your completed workspace records. Not a prediction of hiring success.
              </p>
              <button
                onClick={() => setShowFormula((v) => !v)}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] dark:text-[#7DD3FC] hover:underline cursor-pointer"
              >
                {showFormula ? 'Hide formula' : 'How it is calculated'}
                {showFormula ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {showFormula && (
            <div className="mt-5 pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] space-y-2 text-xs">
              {[
                { label: 'Profile completion (15%)', val: readiness.profileScore },
                { label: 'Resume section coverage (25%)', val: readiness.resumeScore },
                { label: 'Latest ATS estimate (25%)', val: readiness.atsScore },
                { label: 'Latest interview practice score (20%)', val: readiness.interviewScore },
                { label: 'Roadmap milestone progress (15%)', val: readiness.roadmapScore },
              ].map((row) => (
                <div key={row.label} className="flex justify-between text-[#334155] dark:text-[#CBD5E1]">
                  <span>{row.label}</span>
                  <span className="font-mono-code text-[#0B1120] dark:text-white">{row.val}%</span>
                </div>
              ))}
            </div>
          )}
        </Surface>

        <div className="lg:col-span-7 grid grid-cols-2 gap-4">
          <Surface className="p-5 flex flex-col justify-between">
            <span className="text-xs text-[#52637A] dark:text-[#CBD5E1]">Profile completion</span>
            <div className="mt-3 font-display text-3xl font-bold">
              <AnimatedCounter value={profileCompletion} suffix="%" />
            </div>
            <span className="mt-2 text-xs text-[#52637A] dark:text-[#7DD3FC]">{resumes.length} saved resume{resumes.length === 1 ? '' : 's'}</span>
          </Surface>

          <Surface className="p-5 flex flex-col justify-between">
            <span className="text-xs text-[#52637A] dark:text-[#CBD5E1]">Latest ATS estimate</span>
            <div className="mt-3 font-display text-3xl font-bold">
              {latestATS ? <AnimatedCounter value={latestATS.overallScore} suffix="/100" /> : '—'}
            </div>
            <span className="mt-2 text-xs text-[#52637A] dark:text-[#7DD3FC] truncate">
              {latestATS ? latestATS.jobTitle : 'No analysis run yet'}
            </span>
          </Surface>

          <Surface className="p-5 flex flex-col justify-between">
            <span className="text-xs text-[#52637A] dark:text-[#CBD5E1]">Active applications</span>
            <div className="mt-3 font-display text-3xl font-bold">
              <AnimatedCounter value={activeApps.length} />
            </div>
            <span className="mt-2 text-xs text-[#52637A] dark:text-[#7DD3FC]">
              {applications.filter((a) => a.stage === 'Interview').length} in interview stage
            </span>
          </Surface>

          <Surface className="p-5 flex flex-col justify-between">
            <span className="text-xs text-[#52637A] dark:text-[#CBD5E1]">Roadmap progress</span>
            <div className="mt-3 font-display text-3xl font-bold">
              {roadmap.length > 0 ? `${completedMilestones}/${roadmap.length}` : '0/0'}
            </div>
            <span className="mt-2 text-xs text-[#52637A] dark:text-[#7DD3FC]">
              {interviewHistory.length} interview session{interviewHistory.length === 1 ? '' : 's'} logged
            </span>
          </Surface>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* Recommended Next Actions */}
          <Surface className="p-6">
            <h2 className="text-base font-semibold mb-4">Recommended next actions</h2>
            {recommendations.length === 0 ? (
              <p className="text-sm text-[#52637A] dark:text-[#7DD3FC]">
                Your workspace basics are complete. Keep practicing mock interviews or reviewing active applications.
              </p>
            ) : (
              <div className="divide-y divide-[#C8D6E8]/75 dark:divide-[#1E2D4A]">
                {recommendations.map((rec) => (
                  <Link
                    key={rec.title}
                    to={rec.to}
                    className="flex items-center justify-between gap-4 py-3.5 group"
                  >
                    <div>
                      <div className="text-sm font-medium group-hover:text-[#0284C7] transition-colors">
                        {rec.title}
                      </div>
                      <div className="text-xs text-[#52637A] dark:text-[#CBD5E1] mt-0.5">{rec.detail}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#475569] dark:text-[#22D3EE] group-hover:text-[#0284C7] shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </Surface>

          {/* Recent ATS & Interview Snapshots */}
          <Surface className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">Recent ATS analyses</h2>
              <Link to="/app/ats" className="text-xs text-[#0284C7] dark:text-[#7DD3FC] hover:underline">
                View all
              </Link>
            </div>
            {atsHistory.length === 0 ? (
              <p className="text-sm text-[#52637A] dark:text-[#7DD3FC]">
                No ATS analyses yet. Upload a PDF/DOCX or select a saved resume to generate your first audit.
              </p>
            ) : (
              <div className="divide-y divide-[#C8D6E8]/75 dark:divide-[#1E2D4A]">
                {atsHistory.slice(0, 4).map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{item.jobTitle}</div>
                      <div className="text-xs text-[#52637A] dark:text-[#7DD3FC] truncate">{item.sourceName}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-code font-semibold">{item.overallScore}/100</div>
                      <div className="text-[11px] text-[#475569] dark:text-[#22D3EE]">{formatRelativeTime(item.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Upcoming Interviews */}
          <Surface className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">Upcoming interviews</h2>
              <Link to="/app/pipeline" className="text-xs text-[#0284C7] dark:text-[#7DD3FC] hover:underline">
                Pipeline
              </Link>
            </div>
            {upcomingInterviews.length === 0 ? (
              <p className="text-sm text-[#52637A] dark:text-[#7DD3FC]">No interview dates scheduled yet.</p>
            ) : (
              <div className="space-y-3">
                {upcomingInterviews.slice(0, 4).map((app) => (
                  <div
                    key={app.id}
                    className="p-3 rounded-lg bg-[#F8FBFF] dark:bg-[#0A1020] border border-[#C8D6E8]/75 dark:border-[#1E2D4A] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{app.company}</div>
                      <div className="text-xs text-[#52637A] dark:text-[#7DD3FC] truncate">{app.role}</div>
                    </div>
                    <span className="font-mono-code text-xs text-[#0284C7] dark:text-[#7DD3FC] shrink-0">
                      {app.interviewDate}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Surface>

          {/* Recent Activity */}
          <Surface className="p-6">
            <h2 className="text-base font-semibold mb-4">Recent activity</h2>
            {activity.length === 0 ? (
              <p className="text-sm text-[#52637A] dark:text-[#7DD3FC]">Your recent actions will appear here.</p>
            ) : (
              <div className="space-y-3">
                {activity.slice(0, 6).map((act) => (
                  <div key={act.id} className="text-xs flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[#0B1120] dark:text-[#E2E8F0]">{act.action}</span>
                      <div className="text-[11px] text-[#475569] dark:text-[#22D3EE] mt-0.5">{act.category}</div>
                    </div>
                    <span className="text-[11px] text-[#475569] dark:text-[#22D3EE] whitespace-nowrap shrink-0">
                      {formatRelativeTime(act.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>
      </div>
    </div>
  );
}
