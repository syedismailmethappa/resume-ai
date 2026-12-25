import { useMemo, useState } from 'react';
import {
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
import { Select, Surface } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import type { PipelineStage } from '@/src/types';

type DateRange = '7d' | '30d' | '90d' | 'all';

const STAGES: PipelineStage[] = [
  'Interested',
  'Saved',
  'Applied',
  'Recruiter Screening',
  'Technical Assessment',
  'Interview',
  'Final Interview',
  'Offer',
  'Rejected',
  'Withdrawn',
];

const INTERVIEW_STAGES = new Set<PipelineStage>([
  'Recruiter Screening',
  'Technical Assessment',
  'Interview',
  'Final Interview',
  'Offer',
]);

function inRange(isoDate: string | undefined, range: DateRange): boolean {
  if (range === 'all' || !isoDate) return true;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return true;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  return Date.now() - ts <= days * 86400000;
}

export function CareerAnalytics() {
  const { atsHistory, interviewHistory, applications, roadmap, skillAttempts, activity, aiUsageCount } =
    useAppStore();
  const [range, setRange] = useState<DateRange>('all');

  const filteredApps = useMemo(
    () => applications.filter((a) => inRange(a.appliedDate, range)),
    [applications, range]
  );
  const filteredATS = useMemo(
    () => atsHistory.filter((a) => inRange(a.createdAt, range)),
    [atsHistory, range]
  );
  const filteredInterviews = useMemo(
    () => interviewHistory.filter((i) => inRange(i.createdAt, range)),
    [interviewHistory, range]
  );
  const filteredAssessments = useMemo(
    () => skillAttempts.filter((s) => inRange(s.createdAt, range)),
    [skillAttempts, range]
  );
  const filteredActivity = useMemo(
    () => activity.filter((a) => inRange(a.createdAt, range)),
    [activity, range]
  );

  const pipelineData = STAGES.map((stage) => ({
    stage: stage.replace('Recruiter ', 'Rec. ').replace('Technical ', 'Tech. '),
    count: filteredApps.filter((a) => a.stage === stage).length,
  })).filter((d) => d.count > 0 || ['Applied', 'Interview', 'Offer', 'Saved'].includes(d.stage));

  const atsTrend = [...filteredATS]
    .reverse()
    .map((r, i) => ({
      label: `#${i + 1} ${r.jobTitle.slice(0, 12)}`,
      score: r.overallScore,
    }));

  const interviewTrend = [...filteredInterviews]
    .reverse()
    .map((s, i) => ({
      label: `#${i + 1} ${s.config.mode.split(' ')[0]}`,
      overall: s.report.overallScore,
      technical: s.report.technicalKnowledge,
      clarity: s.report.communicationClarity,
    }));

  // Compute interview conversion rate honestly from recorded pipeline entries
  const appliedCount = filteredApps.filter((a) => a.stage !== 'Interested' && a.stage !== 'Saved').length;
  const reachedInterview = filteredApps.filter((a) => INTERVIEW_STAGES.has(a.stage)).length;
  const conversionRate = appliedCount > 0 ? Math.round((reachedInterview / appliedCount) * 100) : 0;

  // Weekly activity grouped by category
  const activityByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const act of filteredActivity) {
      counts.set(act.category, (counts.get(act.category) || 0) + 1);
    }
    return [...counts.entries()].map(([category, count]) => ({ category, count }));
  }, [filteredActivity]);

  const assessmentChart = filteredAssessments.slice(0, 8).reverse().map((a, i) => ({
    label: `#${i + 1} ${a.track.slice(0, 12)}`,
    percent: Math.round((a.score / Math.max(1, a.total)) * 100),
  }));

  const completedRoadmap = roadmap.filter((m) => m.completed).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Career Analytics</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
            Calculated directly from your saved records, analyses, assessments, and pipeline entries.
          </p>
        </div>
        <Select
          value={range}
          onChange={(e) => setRange(e.target.value as DateRange)}
          className="h-9 w-40 text-xs"
          aria-label="Date range filter"
        >
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
          <option value="all">All time</option>
        </Select>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Applications', val: filteredApps.length },
          { label: 'Interview conversion', val: appliedCount > 0 ? `${conversionRate}%` : '—' },
          { label: 'ATS checks run', val: filteredATS.length },
          { label: 'Roadmap progress', val: `${completedRoadmap}/${roadmap.length}` },
          { label: 'AI actions used', val: aiUsageCount },
        ].map((k) => (
          <Surface key={k.label} className="p-5">
            <div className="text-xs text-slate-500">{k.label}</div>
            <div className="mt-2 font-display text-3xl font-bold tabular-nums">{k.val}</div>
          </Surface>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Surface className="p-6">
          <h2 className="text-sm font-semibold mb-4">Application status breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151821',
                    border: '1px solid #252936',
                    borderRadius: 8,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Surface>

        <Surface className="p-6">
          <h2 className="text-sm font-semibold mb-4">ATS estimate history</h2>
          {atsTrend.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Run ATS analyses within this period to populate trend data.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={atsTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151821',
                      border: '1px solid #252936',
                      borderRadius: 8,
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                  />
                  <Line type="monotone" dataKey="score" stroke="#22d3ee" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Surface className="p-6">
          <h2 className="text-sm font-semibold mb-4">Workspace activity by module</h2>
          {activityByCategory.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-slate-500">
              Activity logs will appear here as you use each tool.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activityByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151821',
                      border: '1px solid #252936',
                      borderRadius: 8,
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>

        <Surface className="p-6">
          <h2 className="text-sm font-semibold mb-4">Skill assessment scores (%)</h2>
          {assessmentChart.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-slate-500">
              Complete assessments in the Skill Assessment Center to track progress.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assessmentChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151821',
                      border: '1px solid #252936',
                      borderRadius: 8,
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="percent" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>
      </div>

      <Surface className="p-6">
        <h2 className="text-sm font-semibold mb-4">Interview practice progression</h2>
        {interviewTrend.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Complete mock interviews in Interview Lab to view score trends.
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={interviewTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151821',
                    border: '1px solid #252936',
                    borderRadius: 8,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Line type="monotone" dataKey="overall" name="Overall" stroke="#6366f1" strokeWidth={2.5} />
                <Line type="monotone" dataKey="technical" name="Technical" stroke="#22d3ee" strokeWidth={2} />
                <Line type="monotone" dataKey="clarity" name="Clarity" stroke="#8b5cf6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Surface>
    </div>
  );
}
