import { useMemo, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Download, LayoutGrid, List, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Button, Input, Modal, Select, Surface, Textarea, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import { resumeToPlainText } from '@/src/lib/atsEngine';
import { exportApplicationsCSV } from '@/src/lib/exporters';
import { api, getApiErrorMessage } from '@/src/lib/api';
import { uid } from '@/src/lib/utils';
import type { JobApplication, PipelineStage } from '@/src/types';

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

interface PreparePackage {
  summary: string;
  missingSkills: string[];
  resumeImprovements: string[];
  coverLetterDraft: string;
  interviewQuestions: string[];
  prepChecklist: string[];
}

function AppCard({ app, onEdit }: { app: JobApplication; onEdit: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: app.id });
  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={onEdit}
      className="p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] hover:border-[#06B6D4]/60 cursor-grab active:cursor-grabbing transition-colors space-y-1.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-sm font-semibold truncate">{app.company}</div>
        {app.priority === 'High' && (
          <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">High</span>
        )}
      </div>
      <div className="text-xs text-[#52637A] dark:text-[#CBD5E1] truncate">{app.role}</div>
      <div className="flex items-center justify-between text-[11px] text-[#475569] dark:text-[#22D3EE] pt-1">
        <span className="truncate">{app.workArrangement || app.location || 'Remote'}</span>
        {app.interviewDate && <span className="font-mono-code text-[#0284C7] dark:text-[#7DD3FC] shrink-0">{app.interviewDate}</span>}
      </div>
    </div>
  );
}

function StageColumn({
  stage,
  items,
  onEdit,
}: {
  stage: PipelineStage;
  items: JobApplication[];
  onEdit: (app: JobApplication) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <div
      ref={setNodeRef}
      className={`min-w-[215px] w-[215px] shrink-0 rounded-xl border p-3 transition-colors ${
        isOver
          ? 'border-[#0284C7] bg-[#06B6D4]/6'
          : 'border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF]/82 dark:bg-[#0A1020]'
      }`}
    >
      <div className="flex items-center justify-between mb-3 px-1 gap-2">
        <span className="text-xs font-semibold truncate">{stage}</span>
        <span className="text-xs font-mono-code text-[#475569] dark:text-[#22D3EE] shrink-0">{items.length}</span>
      </div>
      <div className="space-y-2 min-h-[140px]">
        {items.map((app) => (
          <AppCard key={app.id} app={app} onEdit={() => onEdit(app)} />
        ))}
      </div>
    </div>
  );
}

export function JobPipeline() {
  const {
    applications,
    addApplication,
    updateApplication,
    moveApplicationStage,
    deleteApplication,
    resumes,
    coverLetters,
    saveCoverLetter,
    incrementAIUsage,
  } = useAppStore();
  const { toast } = useToast();

  const [view, setView] = useState<'board' | 'table' | 'calendar'>('board');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Calendar month navigation
  const [calDate, setCalDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Prepare for This Job workflow
  const [prepLoading, setPrepLoading] = useState(false);
  const [prepOpen, setPrepOpen] = useState(false);
  const [prepPackage, setPrepPackage] = useState<PreparePackage | null>(null);

  const emptyForm = () => ({
    company: '',
    role: '',
    location: '',
    workArrangement: 'Hybrid' as NonNullable<JobApplication['workArrangement']>,
    salary: '',
    stage: 'Saved' as PipelineStage,
    priority: 'Medium' as NonNullable<JobApplication['priority']>,
    interviewDate: '',
    followUpDate: '',
    recruiterName: '',
    recruiterEmail: '',
    url: '',
    notes: '',
    jobDescription: '',
    resumeId: resumes[0]?.id || '',
    coverLetterId: coverLetters[0]?.id || '',
  });

  const [form, setForm] = useState(emptyForm);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const filtered = applications.filter((a) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      a.company.toLowerCase().includes(q) ||
      a.role.toLowerCase().includes(q) ||
      (a.location || '').toLowerCase().includes(q);
    const matchesPriority = priorityFilter === 'All' || (a.priority || 'Medium') === priorityFilter;
    return matchesSearch && matchesPriority;
  });

  const activeEditing = editingId ? applications.find((a) => a.id === editingId) || null : null;

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (app: JobApplication) => {
    setEditingId(app.id);
    setForm({
      company: app.company,
      role: app.role,
      location: app.location,
      workArrangement: app.workArrangement || 'Hybrid',
      salary: app.salary || '',
      stage: app.stage,
      priority: app.priority || 'Medium',
      interviewDate: app.interviewDate || '',
      followUpDate: app.followUpDate || '',
      recruiterName: app.recruiterName || '',
      recruiterEmail: app.recruiterEmail || '',
      url: app.url || '',
      notes: app.notes,
      jobDescription: app.jobDescription || '',
      resumeId: app.resumeId || '',
      coverLetterId: app.coverLetterId || '',
    });
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!form.company.trim() || !form.role.trim()) {
      toast('Enter company and role name.', 'error');
      return;
    }
    if (editingId) {
      const prev = applications.find((a) => a.id === editingId);
      const timeline = [...(prev?.timeline || [])];
      if (prev && prev.stage !== form.stage) {
        timeline.unshift({ date: new Date().toISOString().slice(0, 10), event: `Stage moved to ${form.stage}` });
      }
      updateApplication(editingId, { ...form, timeline });
      toast('Application updated', 'success');
    } else {
      addApplication({
        ...form,
        appliedDate: new Date().toISOString().slice(0, 10),
        timeline: [{ date: new Date().toISOString().slice(0, 10), event: `Created in ${form.stage}` }],
      });
      toast('Application added', 'success');
    }
    setModalOpen(false);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    moveApplicationStage(String(active.id), String(over.id) as PipelineStage);
  };

  const runPrepareForJob = async () => {
    if (!form.company.trim() || !form.role.trim()) {
      toast('Enter company and role first.', 'error');
      return;
    }
    setPrepLoading(true);
    try {
      const resume = resumes.find((r) => r.id === form.resumeId) || resumes[0];
      const { data } = await api.post('/ai/prepare-job/', {
        company: form.company,
        role: form.role,
        jobDescription: form.jobDescription || form.notes,
        resumeText: resume ? resumeToPlainText(resume) : '',
      });
      setPrepPackage(data as PreparePackage);
      setPrepOpen(true);
      incrementAIUsage();
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setPrepLoading(false);
    }
  };

  const applyPrepPackage = () => {
    if (!prepPackage) return;
    const clId = uid('cl');
    saveCoverLetter({
      id: clId,
      title: `${form.company} — ${form.role} (Prep Draft)`,
      company: form.company,
      role: form.role,
      tone: 'Professional',
      jobDescription: form.jobDescription,
      content: prepPackage.coverLetterDraft,
      updatedAt: new Date().toISOString(),
    });
    const prepNote = [
      `Prep Summary: ${prepPackage.summary}`,
      prepPackage.missingSkills.length ? `Missing Skills: ${prepPackage.missingSkills.join(', ')}` : '',
      prepPackage.prepChecklist.length ? `Checklist:\n- ${prepPackage.prepChecklist.join('\n- ')}` : '',
      prepPackage.interviewQuestions.length ? `Practice Questions:\n- ${prepPackage.interviewQuestions.join('\n- ')}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    const updatedNotes = [form.notes, prepNote].filter(Boolean).join('\n\n---\n\n');
    setForm((f) => ({ ...f, notes: updatedNotes, coverLetterId: clId }));
    if (editingId) {
      updateApplication(editingId, {
        notes: updatedNotes,
        coverLetterId: clId,
        timeline: [
          { date: new Date().toISOString().slice(0, 10), event: 'Saved AI job preparation package & cover letter draft' },
          ...(activeEditing?.timeline || []),
        ],
      });
    }
    setPrepOpen(false);
    toast('Saved preparation checklist and cover letter draft.', 'success');
  };

  // Calendar math
  const calendarDays = useMemo(() => {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateStr: string }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push({ day: null, dateStr: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  }, [calDate]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, Array<{ label: string; kind: 'interview' | 'followup'; app: JobApplication }>>();
    for (const app of filtered) {
      if (app.interviewDate) {
        const list = map.get(app.interviewDate) || [];
        list.push({ label: `${app.company} (Interview)`, kind: 'interview', app });
        map.set(app.interviewDate, list);
      }
      if (app.followUpDate) {
        const list = map.get(app.followUpDate) || [];
        list.push({ label: `${app.company} (Follow-up)`, kind: 'followup', app });
        map.set(app.followUpDate, list);
      }
    }
    return map;
  }, [filtered]);

  const followUps = filtered
    .filter((a) => a.followUpDate || a.interviewDate)
    .sort((a, b) => (a.interviewDate || a.followUpDate || '').localeCompare(b.interviewDate || b.followUpDate || ''));

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Job Pipeline</h1>
          <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
            Track applications across all 10 stages with drag-and-drop, calendar reminders, CSV export, and AI prep packages.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, role, location..."
            className="h-9 w-52 text-xs"
          />
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 w-32 text-xs"
          >
            <option value="All">All priorities</option>
            <option value="High">High priority</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>
          <div className="inline-flex p-1 rounded-lg bg-[#E2E8F2]/65 dark:bg-[#0F172A] border border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs">
            <button
              onClick={() => setView('board')}
              className={`px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer ${view === 'board' ? 'bg-[#F8FBFF] dark:bg-[#162036] shadow-sm font-medium' : 'text-[#52637A] dark:text-[#7DD3FC]'}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Board
            </button>
            <button
              onClick={() => setView('table')}
              className={`px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer ${view === 'table' ? 'bg-[#F8FBFF] dark:bg-[#162036] shadow-sm font-medium' : 'text-[#52637A] dark:text-[#7DD3FC]'}`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              onClick={() => setView('calendar')}
              className={`px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer ${view === 'calendar' ? 'bg-[#F8FBFF] dark:bg-[#162036] shadow-sm font-medium' : 'text-[#52637A] dark:text-[#7DD3FC]'}`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              Calendar
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              exportApplicationsCSV(filtered);
              toast('Exported pipeline CSV', 'success');
            }}
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </Button>
          <Button size="sm" onClick={openNew}>
            <Plus className="w-4 h-4" />
            Add Role
          </Button>
        </div>
      </div>

      {view === 'board' && (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="flex gap-3.5 overflow-x-auto pb-4">
            {STAGES.map((stage) => (
              <StageColumn
                key={stage}
                stage={stage}
                items={filtered.filter((a) => a.stage === stage)}
                onEdit={openEdit}
              />
            ))}
          </div>
        </DndContext>
      )}

      {view === 'table' && (
        <Surface className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs text-[#52637A] dark:text-[#7DD3FC]">
              <tr>
                <th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Stage</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Arrangement</th>
                <th className="px-4 py-3 font-medium">Salary</th>
                <th className="px-4 py-3 font-medium">Interview</th>
                <th className="px-4 py-3 font-medium">Follow-up</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C8D6E8]/75 dark:divide-[#1E2D4A] text-xs">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-[#F8FBFF] dark:hover:bg-[#0A1020]">
                  <td className="px-4 py-3 font-medium">{app.company}</td>
                  <td className="px-4 py-3">{app.role}</td>
                  <td className="px-4 py-3">{app.stage}</td>
                  <td className="px-4 py-3">{app.priority || 'Medium'}</td>
                  <td className="px-4 py-3 text-[#52637A] dark:text-[#7DD3FC]">{app.workArrangement || '—'}</td>
                  <td className="px-4 py-3 font-mono-code text-[#52637A] dark:text-[#7DD3FC]">{app.salary || '—'}</td>
                  <td className="px-4 py-3 font-mono-code text-[#52637A] dark:text-[#7DD3FC]">{app.interviewDate || '—'}</td>
                  <td className="px-4 py-3 font-mono-code text-[#52637A] dark:text-[#7DD3FC]">{app.followUpDate || '—'}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => openEdit(app)} className="text-[#0284C7] dark:text-[#7DD3FC] hover:underline mr-3 cursor-pointer">
                      Open
                    </button>
                    <button onClick={() => deleteApplication(app.id)} className="text-red-500 hover:underline cursor-pointer">
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-[#52637A] dark:text-[#7DD3FC]">
                    No applications match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Surface>
      )}

      {view === 'calendar' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Surface className="lg:col-span-8 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base">
                {calDate.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
              </h2>
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1))}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1))}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#52637A] dark:text-[#7DD3FC]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cell, idx) => {
                const evs = cell.dateStr ? eventsByDate.get(cell.dateStr) || [] : [];
                return (
                  <div
                    key={idx}
                    className={`min-h-[82px] p-1.5 rounded-lg border text-xs ${
                      cell.day
                        ? 'border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020]'
                        : 'border-transparent bg-transparent'
                    }`}
                  >
                    {cell.day && <div className="font-mono-code text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">{cell.day}</div>}
                    <div className="space-y-1">
                      {evs.map((ev, i) => (
                        <button
                          key={i}
                          onClick={() => openEdit(ev.app)}
                          className={`w-full text-left text-[10px] px-1.5 py-0.5 rounded truncate cursor-pointer ${
                            ev.kind === 'interview'
                              ? 'bg-[#06B6D4]/15 text-[#0369A1] dark:text-[#F1F5F9]'
                              : 'bg-[#6366F1]/15 text-[#475569] dark:text-[#7DD3FC]'
                          }`}
                        >
                          {ev.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Surface>

          <Surface className="lg:col-span-4 p-5 space-y-3 h-fit">
            <h2 className="text-sm font-semibold">Upcoming schedule &amp; follow-ups</h2>
            {followUps.length === 0 ? (
              <p className="text-xs text-[#52637A] dark:text-[#7DD3FC]">Add interview or follow-up dates inside any job card.</p>
            ) : (
              <div className="space-y-2.5">
                {followUps.map((app) => (
                  <button
                    key={app.id}
                    onClick={() => openEdit(app)}
                    className="w-full text-left p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] hover:border-[#0284C7] cursor-pointer space-y-1"
                  >
                    <div className="text-xs font-semibold">{app.company} — {app.role}</div>
                    {app.interviewDate && (
                      <div className="text-[11px] text-[#0284C7] dark:text-[#7DD3FC] font-mono-code">Interview: {app.interviewDate}</div>
                    )}
                    {app.followUpDate && (
                      <div className="text-[11px] text-[#0891B2] dark:text-[#7DD3FC] font-mono-code">Follow-up: {app.followUpDate}</div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </Surface>
        </div>
      )}

      {/* Application Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit job application' : 'Add job application'}
        size="lg"
      >
        <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Company</label>
              <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Job title</label>
              <Input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Stage</label>
              <Select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value as PipelineStage })}
              >
                {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <Select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as NonNullable<JobApplication['priority']> })}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Work arrangement</label>
              <Select
                value={form.workArrangement}
                onChange={(e) =>
                  setForm({ ...form, workArrangement: e.target.value as NonNullable<JobApplication['workArrangement']> })
                }
              >
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </Select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Location</label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Salary range</label>
              <Input value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} placeholder="e.g. ₹18–24 LPA" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Job posting URL</label>
              <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://..." />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Interview date</label>
              <Input type="date" value={form.interviewDate} onChange={(e) => setForm({ ...form, interviewDate: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Follow-up reminder date</label>
              <Input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Recruiter name</label>
              <Input value={form.recruiterName} onChange={(e) => setForm({ ...form, recruiterName: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Recruiter email</label>
              <Input value={form.recruiterEmail} onChange={(e) => setForm({ ...form, recruiterEmail: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Associated resume</label>
              <Select value={form.resumeId} onChange={(e) => setForm({ ...form, resumeId: e.target.value })}>
                <option value="">None</option>
                {resumes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Associated cover letter</label>
              <Select value={form.coverLetterId} onChange={(e) => setForm({ ...form, coverLetterId: e.target.value })}>
                <option value="">None</option>
                {coverLetters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </Select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium">Job description</label>
              <Button variant="outline" size="sm" onClick={runPrepareForJob} disabled={prepLoading}>
                <Sparkles className="w-3.5 h-3.5" />
                {prepLoading ? 'Analyzing...' : 'Prepare for This Job'}
              </Button>
            </div>
            <Textarea
              rows={3}
              value={form.jobDescription}
              onChange={(e) => setForm({ ...form, jobDescription: e.target.value })}
              placeholder="Paste the job description to compare with your selected resume..."
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <Textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Contacts, prep items, or feedback notes..."
            />
          </div>

          {activeEditing?.timeline && activeEditing.timeline.length > 0 && (
            <div className="pt-2 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
              <div className="text-xs font-semibold text-[#52637A] dark:text-[#7DD3FC] mb-2">Timeline</div>
              <div className="space-y-1.5 text-xs">
                {activeEditing.timeline.map((t, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 text-[#334155] dark:text-[#CBD5E1]">
                    <span>{t.event}</span>
                    <span className="font-mono-code text-[11px] text-[#475569] dark:text-[#22D3EE] shrink-0">{t.date}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
            {editingId ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-red-500"
                onClick={() => {
                  deleteApplication(editingId);
                  setModalOpen(false);
                }}
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </Button>
            ) : <span />}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button onClick={handleSave}>Save</Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Prepare for This Job Review Modal */}
      <Modal
        open={prepOpen}
        onClose={() => setPrepOpen(false)}
        title={`Preparation Package — ${form.company}`}
        description="Review AI-generated suggestions carefully before saving. Nothing is saved or submitted automatically."
        size="lg"
      >
        {prepPackage && (
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1 text-xs">
            <div className="p-3.5 rounded-lg bg-[#F8FBFF] dark:bg-[#0A1020] border border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
              <div className="font-semibold mb-1">Alignment summary</div>
              <p className="text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{prepPackage.summary}</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                <div className="font-semibold mb-1.5">Missing skills</div>
                <ul className="list-disc pl-4 space-y-1 text-[#334155] dark:text-[#CBD5E1]">
                  {prepPackage.missingSkills.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
              <div className="p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                <div className="font-semibold mb-1.5">Resume improvements</div>
                <ul className="list-disc pl-4 space-y-1 text-[#334155] dark:text-[#CBD5E1]">
                  {prepPackage.resumeImprovements.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            </div>
            <div className="p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
              <div className="font-semibold mb-1.5">Interview questions to rehearse</div>
              <ul className="list-disc pl-4 space-y-1 text-[#334155] dark:text-[#CBD5E1]">
                {prepPackage.interviewQuestions.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div className="p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
              <div className="font-semibold mb-1.5">Preparation checklist</div>
              <ul className="list-disc pl-4 space-y-1 text-[#334155] dark:text-[#CBD5E1]">
                {prepPackage.prepChecklist.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div className="p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
              <div className="font-semibold mb-1.5">Proposed cover letter draft</div>
              <p className="whitespace-pre-wrap text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                {prepPackage.coverLetterDraft}
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
              <Button variant="outline" onClick={() => setPrepOpen(false)}>Discard</Button>
              <Button onClick={applyPrepPackage}>Approve &amp; Save Draft + Notes</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
