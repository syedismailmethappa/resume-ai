import { useState } from 'react';
import { CalendarDays, Check, ListChecks, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { Button, Input, Select, Surface, Textarea, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import { api, getApiErrorMessage } from '@/src/lib/api';
import { uid } from '@/src/lib/utils';
import type { RoadmapMilestone } from '@/src/types';

export function CareerRoadmap() {
  const {
    roadmap,
    setRoadmap,
    toggleRoadmapMilestone,
    addRoadmapMilestone,
    updateRoadmapMilestone,
    deleteRoadmapMilestone,
    accounts,
    currentUserId,
    incrementAIUsage,
  } = useAppStore();
  const { toast } = useToast();
  const user = accounts.find((a) => a.id === currentUserId);

  const [targetRole, setTargetRole] = useState(user?.profile.desiredRole || 'Senior Software Engineer');
  const [currentSkills, setCurrentSkills] = useState((user?.profile.technicalSkills || []).join(', '));
  const [experienceLevel, setExperienceLevel] = useState(user?.profile.experienceLevel || 'Mid-Level (2-5 yrs)');
  const [weeklyHours, setWeeklyHours] = useState(user?.profile.learningAvailability || '6 hours / week');
  const [targetWeeks, setTargetWeeks] = useState('12');

  const [viewMode, setViewMode] = useState<'checklist' | 'weekly'>('checklist');
  const [generating, setGenerating] = useState(false);
  const [phaseFilter, setPhaseFilter] = useState<string>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState({
    title: '',
    phase: 'Core Mastery' as RoadmapMilestone['phase'],
    durationWeeks: 2,
    description: '',
    deliverable: '',
    dueDate: '',
  });

  const completed = roadmap.filter((m) => m.completed).length;
  const pct = roadmap.length > 0 ? Math.round((completed / roadmap.length) * 100) : 0;

  const generateWithAI = async (preserveCompleted: boolean) => {
    setGenerating(true);
    try {
      const skills = currentSkills.split(',').map((s) => s.trim()).filter(Boolean);
      const { data } = await api.post('/ai/roadmap/', {
        currentRole: `${user?.profile.currentRole || 'Developer'} (${experienceLevel})`,
        desiredRole: targetRole,
        skills,
        weeklyHours: `${weeklyHours}, target horizon ${targetWeeks} weeks`,
      });
      const rawItems = (data.milestones || []) as Array<Omit<RoadmapMilestone, 'id' | 'completed'>>;
      const generated: RoadmapMilestone[] = rawItems.map((m, idx) => ({
        ...m,
        id: uid('rm'),
        completed: false,
        dueDate: new Date(Date.now() + (idx + 1) * 14 * 86400000).toISOString().slice(0, 10),
      }));
      if (generated.length > 0) {
        if (preserveCompleted) {
          const kept = roadmap.filter((m) => m.completed);
          setRoadmap([...kept, ...generated]);
          toast(`Kept ${kept.length} completed stage(s) and regenerated remaining path.`, 'success');
        } else {
          setRoadmap(generated);
          toast('Generated personalized career roadmap', 'success');
        }
        incrementAIUsage();
      }
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleAdd = () => {
    if (!draft.title.trim()) return;
    addRoadmapMilestone({ ...draft, completed: false });
    setDraft({ title: '', phase: 'Core Mastery', durationWeeks: 2, description: '', deliverable: '', dueDate: '' });
    setShowAdd(false);
    toast('Custom task added');
  };

  const visible = roadmap.filter((m) => phaseFilter === 'All' || m.phase === phaseFilter);

  // Build weekly schedule projection from durationWeeks
  let runningWeek = 1;
  const weeklyBlocks = roadmap.map((m) => {
    const start = runningWeek;
    const end = start + Math.max(1, m.durationWeeks) - 1;
    runningWeek = end + 1;
    return { ...m, weekRange: start === end ? `Week ${start}` : `Weeks ${start}–${end}` };
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Career Roadmap</h1>
          <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
            Stage-by-stage learning plan with custom tasks, adjustable deadlines, and weekly pacing. No fabricated course links.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="w-4 h-4" />
            Add Task
          </Button>
          {completed > 0 && (
            <Button variant="outline" size="sm" onClick={() => generateWithAI(true)} disabled={generating}>
              <RefreshCw className="w-3.5 h-3.5" />
              Regenerate Incomplete
            </Button>
          )}
          <Button size="sm" onClick={() => generateWithAI(false)} disabled={generating}>
            <Sparkles className="w-4 h-4" />
            {generating ? 'Planning...' : 'Generate Roadmap'}
          </Button>
        </div>
      </div>

      {/* Planning Inputs */}
      <Surface className="p-5 grid sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div>
          <label className="block font-medium mb-1">Target role</label>
          <Input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} />
        </div>
        <div>
          <label className="block font-medium mb-1">Current skills</label>
          <Input
            value={currentSkills}
            onChange={(e) => setCurrentSkills(e.target.value)}
            placeholder="React, SQL, Python..."
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Experience</label>
          <Input value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)} />
        </div>
        <div>
          <label className="block font-medium mb-1">Available time</label>
          <Input value={weeklyHours} onChange={(e) => setWeeklyHours(e.target.value)} placeholder="6 hrs/week" />
        </div>
        <div>
          <label className="block font-medium mb-1">Completion period (wks)</label>
          <Input type="number" min={2} max={52} value={targetWeeks} onChange={(e) => setTargetWeeks(e.target.value)} />
        </div>
      </Surface>

      {/* Progress */}
      <Surface className="p-5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">Overall completion</span>
          <span className="font-mono-code">
            {completed}/{roadmap.length} milestones ({pct}%) · Est. {Math.max(0, runningWeek - 1)} total weeks
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#E2E8F2] dark:bg-[#162036] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#06B6D4] to-[#6366F1] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </Surface>

      {/* View & Phase Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Foundation', 'Core Mastery', 'Portfolio', 'Interview Readiness'].map((ph) => (
            <button
              key={ph}
              onClick={() => setPhaseFilter(ph)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                phaseFilter === ph
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-[#F8FBFF] dark:bg-[#0F172A] border border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-[#334155] dark:text-[#CBD5E1]'
              }`}
            >
              {ph}
            </button>
          ))}
        </div>
        <div className="inline-flex p-1 rounded-lg bg-[#E2E8F2]/65 dark:bg-[#0F172A] border border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs">
          <button
            onClick={() => setViewMode('checklist')}
            className={`px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer ${
              viewMode === 'checklist' ? 'bg-[#F8FBFF] dark:bg-[#162036] font-medium shadow-sm' : 'text-[#52637A] dark:text-[#7DD3FC]'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Checklist
          </button>
          <button
            onClick={() => setViewMode('weekly')}
            className={`px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer ${
              viewMode === 'weekly' ? 'bg-[#F8FBFF] dark:bg-[#162036] font-medium shadow-sm' : 'text-[#52637A] dark:text-[#7DD3FC]'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Weekly Planner
          </button>
        </div>
      </div>

      {showAdd && (
        <Surface className="p-5 space-y-3">
          <div className="grid sm:grid-cols-4 gap-3">
            <Input
              placeholder="Milestone / task title"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="sm:col-span-2"
            />
            <Select
              value={draft.phase}
              onChange={(e) => setDraft({ ...draft, phase: e.target.value as RoadmapMilestone['phase'] })}
            >
              <option>Foundation</option>
              <option>Core Mastery</option>
              <option>Portfolio</option>
              <option>Interview Readiness</option>
            </Select>
            <Input
              type="date"
              value={draft.dueDate}
              onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
            />
          </div>
          <Textarea
            rows={2}
            placeholder="Learning objective or skill gap addressed"
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              placeholder="Concrete deliverable"
              value={draft.deliverable}
              onChange={(e) => setDraft({ ...draft, deliverable: e.target.value })}
            />
            <Input
              type="number"
              min={1}
              max={16}
              value={draft.durationWeeks}
              onChange={(e) => setDraft({ ...draft, durationWeeks: Number(e.target.value) })}
              placeholder="Duration (weeks)"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button size="sm" onClick={handleAdd}>Save Task</Button>
          </div>
        </Surface>
      )}

      {viewMode === 'checklist' ? (
        <div className="space-y-3">
          {visible.length === 0 ? (
            <Surface className="p-10 text-center text-sm text-[#52637A] dark:text-[#7DD3FC]">
              No milestones yet. Enter your target role and click “Generate Roadmap” or add a custom task.
            </Surface>
          ) : (
            visible.map((m, idx) => (
              <Surface key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-start gap-4">
                <button
                  onClick={() => toggleRoadmapMilestone(m.id)}
                  aria-label={m.completed ? 'Mark incomplete' : 'Mark complete'}
                  className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    m.completed
                      ? 'bg-[#0284C7] border-[#0284C7] text-white'
                      : 'border-[#94A3B8]/70 dark:border-[#283B60]'
                  }`}
                >
                  {m.completed && <Check className="w-3.5 h-3.5" />}
                </button>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="text-xs text-[#52637A] dark:text-[#7DD3FC]">
                    Stage {idx + 1} · {m.phase} · {m.durationWeeks} week{m.durationWeeks === 1 ? '' : 's'}
                  </div>
                  <h3 className={`font-semibold text-base ${m.completed ? 'line-through opacity-60' : ''}`}>
                    {m.title}
                  </h3>
                  <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">{m.description}</p>
                  <p className="text-xs text-[#0284C7] dark:text-[#7DD3FC] pt-1">
                    Deliverable: {m.deliverable}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Input
                    type="date"
                    value={m.dueDate || ''}
                    onChange={(e) => updateRoadmapMilestone(m.id, { dueDate: e.target.value })}
                    className="h-8 text-xs w-36"
                    aria-label="Target deadline"
                  />
                  <button
                    onClick={() => deleteRoadmapMilestone(m.id)}
                    aria-label="Delete milestone"
                    className="text-[#475569] dark:text-[#22D3EE] hover:text-red-500 cursor-pointer p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </Surface>
            ))
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {weeklyBlocks.map((m) => (
            <Surface key={m.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-code font-semibold text-[#0284C7] dark:text-[#7DD3FC]">
                    {m.weekRange}
                  </span>
                  <span className="text-[#52637A] dark:text-[#7DD3FC]">{m.phase}</span>
                </div>
                <h3 className={`font-semibold text-sm ${m.completed ? 'line-through opacity-60' : ''}`}>
                  {m.title}
                </h3>
                <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{m.deliverable}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs">
                <span className="font-mono-code text-[#475569] dark:text-[#22D3EE]">{m.dueDate || 'No date set'}</span>
                <button
                  onClick={() => toggleRoadmapMilestone(m.id)}
                  className="text-[#0284C7] dark:text-[#7DD3FC] hover:underline font-medium cursor-pointer"
                >
                  {m.completed ? 'Completed' : 'Mark done'}
                </button>
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}
