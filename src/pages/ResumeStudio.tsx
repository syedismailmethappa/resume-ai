import { useMemo, useRef, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Maximize2,
  Minimize2,
  Palette,
  Plus,
  Redo2,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import { Button, Input, Modal, Select, Textarea, useToast } from '@/src/components/ui';
import { ResumeDocument } from '@/src/components/ResumeDocument';
import { RESUME_TEMPLATES, getTemplateSpec } from '@/src/data/templates';
import { useAppStore } from '@/src/store/useAppStore';
import { api, getApiErrorMessage } from '@/src/lib/api';
import { exportResumeDOCX, exportResumePDF, exportResumeTXT } from '@/src/lib/exporters';
import { formatRelativeTime, uid } from '@/src/lib/utils';
import type { Resume, ResumeItem, ResumeSection, ResumeStyleSettings } from '@/src/types';

const AI_ACTIONS = [
  { id: 'improve', label: 'Improve writing' },
  { id: 'grammar', label: 'Fix grammar' },
  { id: 'professional', label: 'Make professional' },
  { id: 'shorten', label: 'Shorten' },
  { id: 'expand', label: 'Expand' },
  { id: 'summary', label: 'Generate summary' },
  { id: 'bullets', label: 'Improve bullet points' },
  { id: 'action_verbs', label: 'Suggest action verbs' },
  { id: 'achievements', label: 'Highlight achievements' },
  { id: 'tailor', label: 'Tailor to job description' },
  { id: 'paragraph_to_bullets', label: 'Paragraph to bullets' },
];

const ACCENT_SWATCHES = ['#0f172a', '#4f46e5', '#6366f1', '#2563eb', '#0891b2', '#7c3aed', '#0f766e', '#991b1b'];

function SortableSectionRow({
  section,
  active,
  onSelect,
  onToggleVisible,
}: {
  section: ResumeSection;
  active: boolean;
  onSelect: () => void;
  onToggleVisible: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: section.id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
        active
          ? 'bg-[#06B6D4]/14 text-[#0369A1] dark:text-[#F1F5F9] font-medium'
          : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036]'
      }`}
    >
      <button
        {...attributes}
        {...listeners}
        className="p-0.5 text-[#475569] dark:text-[#22D3EE] hover:text-[#334155] cursor-grab active:cursor-grabbing"
        aria-label={`Reorder ${section.label}`}
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>
      <button onClick={onSelect} className="flex-1 text-left truncate cursor-pointer">
        {section.label}
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleVisible();
        }}
        className="p-0.5 text-[#475569] dark:text-[#22D3EE] hover:text-[#334155] dark:hover:text-white cursor-pointer"
        aria-label={section.visible ? 'Hide section' : 'Show section'}
      >
        {section.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-60" />}
      </button>
    </div>
  );
}

export function ResumeStudio() {
  const {
    resumes,
    activeResumeId,
    setActiveResume,
    createResume,
    updateResume,
    duplicateResume,
    deleteResume,
    saveResumeVersion,
    restoreResumeVersion,
  } = useAppStore();
  const { toast } = useToast();

  const activeResume = useMemo(
    () => resumes.find((r) => r.id === activeResumeId) || resumes[0] || null,
    [resumes, activeResumeId]
  );

  const [selectedSectionId, setSelectedSectionId] = useState<string>('personal');
  const [rightTab, setRightTab] = useState<'ai' | 'design' | 'versions'>('ai');
  const [fullPreview, setFullPreview] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [newSectionModal, setNewSectionModal] = useState(false);
  const [newSectionLabel, setNewSectionLabel] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [tplFilter, setTplFilter] = useState<'All' | 'ATS' | 'Creative'>('All');

  // Panel widths
  const [leftWidth, setLeftWidth] = useState(320);
  const [rightWidth, setRightWidth] = useState(310);

  // Undo / Redo stacks
  const undoStack = useRef<Resume[]>([]);
  const redoStack = useRef<Resume[]>([]);

  // AI assistant state
  const [aiAction, setAiAction] = useState('improve');
  const [aiInput, setAiInput] = useState('');
  const [aiJobDesc, setAiJobDesc] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{
    original: string;
    suggestion: string;
    rationale: string;
    caution?: string;
    targetSectionId?: string;
  } | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  if (!activeResume) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">No resumes yet</h1>
        <p className="mt-2 text-sm text-[#52637A] dark:text-[#7DD3FC]">Create your first resume to open the Resume Studio editor.</p>
        <Button className="mt-6" onClick={() => createResume('Primary Resume')}>
          <Plus className="w-4 h-4" />
          Create Resume
        </Button>
      </div>
    );
  }

  const commitChange = (updater: (r: Resume) => Resume) => {
    undoStack.current.push(JSON.parse(JSON.stringify(activeResume)));
    if (undoStack.current.length > 25) undoStack.current.shift();
    redoStack.current = [];
    updateResume(activeResume.id, updater);
  };

  const handleUndo = () => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    redoStack.current.push(JSON.parse(JSON.stringify(activeResume)));
    updateResume(activeResume.id, () => prev);
    toast('Undid last change');
  };

  const handleRedo = () => {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(JSON.parse(JSON.stringify(activeResume)));
    updateResume(activeResume.id, () => next);
    toast('Redid change');
  };

  const activeSection = activeResume.sections.find((s) => s.id === selectedSectionId) || null;
  const spec = getTemplateSpec(activeResume.style.templateId);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = activeResume.sections.findIndex((s) => s.id === active.id);
    const newIndex = activeResume.sections.findIndex((s) => s.id === over.id);
    commitChange((r) => ({ ...r, sections: arrayMove(r.sections, oldIndex, newIndex) }));
  };

  const updateStyle = (partial: Partial<ResumeStyleSettings>) => {
    commitChange((r) => ({ ...r, style: { ...r.style, ...partial } }));
  };

  const addItem = (secId: string) => {
    const newItem: ResumeItem = {
      id: uid('it'),
      title: 'New Entry',
      subtitle: 'Organization / Tech Stack',
      startDate: '2024',
      endDate: 'Present',
      bullets: ['Describe your responsibility or deliverable clearly.'],
    };
    commitChange((r) => ({
      ...r,
      sections: r.sections.map((s) => (s.id === secId ? { ...s, items: [...s.items, newItem] } : s)),
    }));
  };

  const updateItem = (secId: string, itemId: string, partial: Partial<ResumeItem>) => {
    commitChange((r) => ({
      ...r,
      sections: r.sections.map((s) =>
        s.id === secId
          ? { ...s, items: s.items.map((it) => (it.id === itemId ? { ...it, ...partial } : it)) }
          : s
      ),
    }));
  };

  const removeItem = (secId: string, itemId: string) => {
    commitChange((r) => ({
      ...r,
      sections: r.sections.map((s) =>
        s.id === secId ? { ...s, items: s.items.filter((it) => it.id !== itemId) } : s
      ),
    }));
  };

  const handleAddCustomSection = () => {
    if (!newSectionLabel.trim()) return;
    const sec: ResumeSection = {
      id: uid('sec'),
      type: 'custom',
      label: newSectionLabel.trim(),
      visible: true,
      textContent: '',
      items: [],
    };
    commitChange((r) => ({ ...r, sections: [...r.sections, sec] }));
    setSelectedSectionId(sec.id);
    setNewSectionLabel('');
    setNewSectionModal(false);
  };

  const runAIAssist = async () => {
    const sourceText =
      aiInput.trim() ||
      activeSection?.textContent ||
      activeSection?.items.map((i) => i.bullets.join('\n')).join('\n') ||
      '';
    if (!sourceText.trim() && aiAction !== 'summary') {
      toast('Enter or select text to improve first.', 'error');
      return;
    }
    setAiLoading(true);
    setAiResult(null);
    try {
      const context = `${activeResume.personal.headline} | Sections: ${activeResume.sections
        .filter((s) => s.visible)
        .map((s) => `${s.label}: ${s.textContent || s.items.map((i) => `${i.title} ${i.bullets.join(' ')}`).join('; ')}`)
        .join(' | ')
        .slice(0, 2500)}`;

      const { data } = await api.post('/ai/resume-assist/', {
        action: aiAction,
        content: sourceText,
        context,
        jobDescription: aiJobDesc,
      });
      setAiResult({
        original: sourceText,
        suggestion: data.suggestion,
        rationale: data.rationale,
        caution: data.caution,
        targetSectionId: activeSection?.id,
      });
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAISuggestion = () => {
    if (!aiResult) return;
    const targetSec = activeResume.sections.find((s) => s.id === aiResult.targetSectionId);
    if (targetSec && (targetSec.type === 'summary' || targetSec.type === 'skills' || targetSec.type === 'custom' || targetSec.items.length === 0)) {
      commitChange((r) => ({
        ...r,
        sections: r.sections.map((s) =>
          s.id === targetSec.id ? { ...s, textContent: aiResult.suggestion } : s
        ),
      }));
      toast(`Applied suggested text to ${targetSec.label}`, 'success');
    } else if (targetSec && targetSec.items.length > 0) {
      const bullets = aiResult.suggestion
        .split('\n')
        .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
        .filter(Boolean);
      commitChange((r) => ({
        ...r,
        sections: r.sections.map((s) =>
          s.id === targetSec.id
            ? {
                ...s,
                items: s.items.map((it, idx) => (idx === 0 ? { ...it, bullets } : it)),
              }
            : s
        ),
      }));
      toast(`Updated bullets in ${targetSec.items[0].title}`, 'success');
    } else {
      navigator.clipboard?.writeText(aiResult.suggestion);
      toast('Copied suggestion to clipboard.', 'success');
    }
    setAiResult(null);
  };

  const startResize = (side: 'left' | 'right', e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = side === 'left' ? leftWidth : rightWidth;
    const onMove = (ev: MouseEvent) => {
      const delta = ev.clientX - startX;
      if (side === 'left') setLeftWidth(Math.max(250, Math.min(460, startW + delta)));
      else setRightWidth(Math.max(260, Math.min(440, startW - delta)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const filteredTemplates = RESUME_TEMPLATES.filter((t) => {
    if (tplFilter === 'ATS') return t.atsOptimized;
    if (tplFilter === 'Creative') return !t.atsOptimized;
    return true;
  });

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      {/* Studio Toolbar */}
      <div className="px-4 py-2.5 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <select
            value={activeResume.id}
            onChange={(e) => setActiveResume(e.target.value)}
            aria-label="Select resume"
            className="h-8 px-2.5 text-xs font-medium rounded-md border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] max-w-[210px] truncate"
          >
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
          <Button size="icon" variant="ghost" onClick={() => createResume()} title="New resume" className="h-8 w-8">
            <Plus className="w-4 h-4" />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => duplicateResume(activeResume.id)} title="Duplicate resume" className="h-8 w-8">
            <Copy className="w-3.5 h-3.5" />
          </Button>
          {resumes.length > 1 && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => {
                deleteResume(activeResume.id);
                toast('Resume deleted');
              }}
              title="Delete resume"
              className="h-8 w-8 text-red-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
          <span className="hidden xl:inline text-[11px] text-[#475569] dark:text-[#22D3EE] pl-2">
            Auto-saved · {formatRelativeTime(activeResume.updatedAt)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button size="icon" variant="ghost" onClick={handleUndo} disabled={undoStack.current.length === 0} title="Undo" className="h-8 w-8">
            <Undo2 className="w-3.5 h-3.5" />
          </Button>
          <Button size="icon" variant="ghost" onClick={handleRedo} disabled={redoStack.current.length === 0} title="Redo" className="h-8 w-8">
            <Redo2 className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setFullPreview((v) => !v)}
          >
            {fullPreview ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{fullPreview ? 'Exit Preview' : 'Preview'}</span>
          </Button>

          <div className="relative">
            <Button size="sm" onClick={() => setExportOpen((v) => !v)}>
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>
            {exportOpen && (
              <div
                className="absolute right-0 mt-1.5 w-48 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] shadow-xl py-1 z-40 text-xs"
                onMouseLeave={() => setExportOpen(false)}
              >
                <button
                  onClick={() => {
                    exportResumePDF(activeResume);
                    setExportOpen(false);
                    toast('Exported selectable-text PDF', 'success');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
                >
                  PDF (Text-selectable)
                </button>
                <button
                  onClick={async () => {
                    await exportResumeDOCX(activeResume);
                    setExportOpen(false);
                    toast('Exported DOCX document', 'success');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
                >
                  Word (.docx)
                </button>
                <button
                  onClick={() => {
                    exportResumeTXT(activeResume);
                    setExportOpen(false);
                    toast('Exported plain text file', 'success');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
                >
                  Plain Text (.txt)
                </button>
                <button
                  onClick={() => {
                    setExportOpen(false);
                    window.print();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]"
                >
                  Browser Print View
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Three-panel Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* LEFT PANEL: Sections & Content Editor */}
        {!fullPreview && (
          <>
            <aside
              className="w-full lg:w-auto shrink-0 border-b lg:border-b-0 lg:border-r border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020] overflow-y-auto p-4 space-y-5 max-h-[45vh] lg:max-h-none"
              style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? leftWidth : undefined }}
            >
              <div>
                <label className="block text-[11px] font-medium text-[#52637A] dark:text-[#7DD3FC] mb-1">Resume title</label>
                <Input
                  value={activeResume.title}
                  onChange={(e) => commitChange((r) => ({ ...r, title: e.target.value }))}
                  className="h-8 text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold text-[#52637A] dark:text-[#7DD3FC]">Sections (drag to reorder)</span>
                  <button
                    onClick={() => setNewSectionModal(true)}
                    className="text-[11px] text-[#0284C7] dark:text-[#7DD3FC] hover:underline cursor-pointer"
                  >
                    + Custom
                  </button>
                </div>

                <button
                  onClick={() => setSelectedSectionId('personal')}
                  className={`w-full text-left px-2.5 py-1.5 mb-1 rounded-lg text-xs cursor-pointer ${
                    selectedSectionId === 'personal'
                      ? 'bg-[#06B6D4]/14 text-[#0369A1] dark:text-[#F1F5F9] font-medium'
                      : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036]'
                  }`}
                >
                  Personal information
                </button>

                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext
                    items={activeResume.sections.map((s) => s.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-0.5">
                      {activeResume.sections.map((sec) => (
                        <SortableSectionRow
                          key={sec.id}
                          section={sec}
                          active={selectedSectionId === sec.id}
                          onSelect={() => setSelectedSectionId(sec.id)}
                          onToggleVisible={() =>
                            commitChange((r) => ({
                              ...r,
                              sections: r.sections.map((s) =>
                                s.id === sec.id ? { ...s, visible: !s.visible } : s
                              ),
                            }))
                          }
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>

              {/* Active Section Form */}
              <div className="pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] space-y-3">
                {selectedSectionId === 'personal' ? (
                  <>
                    <div className="text-xs font-semibold">Personal details</div>
                    {(
                      [
                        ['fullName', 'Full name'],
                        ['headline', 'Professional headline'],
                        ['email', 'Email'],
                        ['phone', 'Phone'],
                        ['location', 'Location'],
                        ['linkedin', 'LinkedIn'],
                        ['github', 'GitHub'],
                        ['website', 'Portfolio / Website'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">{label}</label>
                        <Input
                          value={activeResume.personal[key] || ''}
                          onChange={(e) =>
                            commitChange((r) => ({
                              ...r,
                              personal: { ...r.personal, [key]: e.target.value },
                            }))
                          }
                          className="h-8 text-xs"
                        />
                      </div>
                    ))}
                  </>
                ) : activeSection ? (
                  <>
                    <div className="flex items-center justify-between">
                      <Input
                        value={activeSection.label}
                        onChange={(e) =>
                          commitChange((r) => ({
                            ...r,
                            sections: r.sections.map((s) =>
                              s.id === activeSection.id ? { ...s, label: e.target.value } : s
                            ),
                          }))
                        }
                        className="h-8 text-xs font-semibold mr-2"
                      />
                      {activeSection.type === 'custom' && (
                        <button
                          onClick={() => {
                            commitChange((r) => ({
                              ...r,
                              sections: r.sections.filter((s) => s.id !== activeSection.id),
                            }));
                            setSelectedSectionId('personal');
                          }}
                          className="p-1 text-red-500 cursor-pointer"
                          aria-label="Remove section"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {(activeSection.type === 'summary' ||
                      activeSection.type === 'skills' ||
                      activeSection.type === 'languages' ||
                      activeSection.type === 'custom') && (
                      <Textarea
                        rows={4}
                        value={activeSection.textContent || ''}
                        onChange={(e) =>
                          commitChange((r) => ({
                            ...r,
                            sections: r.sections.map((s) =>
                              s.id === activeSection.id ? { ...s, textContent: e.target.value } : s
                            ),
                          }))
                        }
                        placeholder={`Write your ${activeSection.label.toLowerCase()}...`}
                        className="text-xs"
                      />
                    )}

                    {activeSection.type !== 'summary' &&
                      activeSection.type !== 'languages' && (
                        <div className="space-y-3">
                          {activeSection.items.map((item) => (
                            <div
                              key={item.id}
                              className="p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <Input
                                  value={item.title}
                                  onChange={(e) => updateItem(activeSection.id, item.id, { title: e.target.value })}
                                  placeholder="Title / Degree / Role"
                                  className="h-7 text-xs font-medium"
                                />
                                <button
                                  onClick={() => removeItem(activeSection.id, item.id)}
                                  className="text-[#475569] dark:text-[#22D3EE] hover:text-red-500 cursor-pointer"
                                  aria-label="Delete item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <Input
                                value={item.subtitle || ''}
                                onChange={(e) => updateItem(activeSection.id, item.id, { subtitle: e.target.value })}
                                placeholder="Company / School / Tech stack"
                                className="h-7 text-xs"
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <Input
                                  value={item.startDate || ''}
                                  onChange={(e) => updateItem(activeSection.id, item.id, { startDate: e.target.value })}
                                  placeholder="Start"
                                  className="h-7 text-xs"
                                />
                                <Input
                                  value={item.endDate || ''}
                                  onChange={(e) => updateItem(activeSection.id, item.id, { endDate: e.target.value })}
                                  placeholder="End"
                                  className="h-7 text-xs"
                                />
                              </div>
                              <Textarea
                                rows={3}
                                value={item.bullets.join('\n')}
                                onChange={(e) =>
                                  updateItem(activeSection.id, item.id, {
                                    bullets: e.target.value.split('\n'),
                                  })
                                }
                                placeholder="One bullet point per line"
                                className="text-xs"
                              />
                            </div>
                          ))}
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full justify-center"
                            onClick={() => addItem(activeSection.id)}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add entry
                          </Button>
                        </div>
                      )}
                  </>
                ) : null}
              </div>
            </aside>
            <div
              onMouseDown={(e) => startResize('left', e)}
              className="hidden lg:block w-1 cursor-col-resize hover:bg-[#06B6D4]/60 transition-colors shrink-0"
              title="Resize editor panel"
            />
          </>
        )}

        {/* CENTER PANEL: Live Document Preview */}
        <div className="flex-1 min-w-0 bg-[#E2E8F2]/85 dark:bg-[#050811] overflow-y-auto p-4 sm:p-8 flex flex-col items-center">
          <div className="w-full max-w-[780px] mb-3 flex items-center justify-between text-xs text-[#52637A] dark:text-[#CBD5E1]">
            <span>
              {spec.name} · {spec.atsOptimized ? 'ATS-friendly single column' : 'Creative visual layout'}
            </span>
            <span className="font-mono-code">
              {activeResume.style.pageSize === 'LETTER' ? 'US Letter' : 'A4'}
            </span>
          </div>
          <div className="w-full max-w-[780px]">
            <ResumeDocument id="resume-print-surface" resume={activeResume} />
          </div>
        </div>

        {/* RIGHT PANEL: AI Assistant, Design & Version History */}
        {!fullPreview && (
          <>
            <div
              onMouseDown={(e) => startResize('right', e)}
              className="hidden lg:block w-1 cursor-col-resize hover:bg-[#06B6D4]/60 transition-colors shrink-0"
              title="Resize inspector panel"
            />
            <aside
              className="w-full lg:w-auto shrink-0 border-t lg:border-t-0 lg:border-l border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020] flex flex-col max-h-[45vh] lg:max-h-none overflow-hidden"
              style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? rightWidth : undefined }}
            >
              <div className="grid grid-cols-3 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs font-medium shrink-0">
                {[
                  { id: 'ai', label: 'AI Edit', icon: Sparkles },
                  { id: 'design', label: 'Design', icon: Palette },
                  { id: 'versions', label: 'Versions', icon: History },
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setRightTab(tab.id as 'ai' | 'design' | 'versions')}
                      className={`py-2.5 flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
                        rightTab === tab.id
                          ? 'border-[#0284C7] text-[#0284C7] dark:text-[#F1F5F9]'
                          : 'border-transparent text-[#52637A] dark:text-[#7DD3FC] hover:text-[#0B1120] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {rightTab === 'ai' && (
                  <>
                    <p className="text-[11px] text-[#52637A] dark:text-[#CBD5E1] leading-relaxed">
                      Suggestions never invent experience, skills, or numbers. Review side-by-side before applying.
                    </p>
                    <div>
                      <label className="block text-[11px] font-medium text-[#52637A] dark:text-[#7DD3FC] mb-1">Action</label>
                      <Select
                        value={aiAction}
                        onChange={(e) => setAiAction(e.target.value)}
                        className="h-9 text-xs"
                      >
                        {AI_ACTIONS.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#52637A] dark:text-[#7DD3FC] mb-1">
                        Text to refine (optional if editing active section)
                      </label>
                      <Textarea
                        rows={3}
                        value={aiInput}
                        onChange={(e) => setAiInput(e.target.value)}
                        placeholder={
                          activeSection
                            ? `Leave blank to refine "${activeSection.label}"`
                            : 'Paste a bullet or summary...'
                        }
                        className="text-xs"
                      />
                    </div>
                    {aiAction === 'tailor' && (
                      <div>
                        <label className="block text-[11px] font-medium text-[#52637A] dark:text-[#7DD3FC] mb-1">
                          Target job description
                        </label>
                        <Textarea
                          rows={3}
                          value={aiJobDesc}
                          onChange={(e) => setAiJobDesc(e.target.value)}
                          placeholder="Paste role requirements..."
                          className="text-xs"
                        />
                      </div>
                    )}
                    <Button
                      onClick={runAIAssist}
                      disabled={aiLoading}
                      size="sm"
                      className="w-full justify-center"
                    >
                      {aiLoading ? 'Generating suggestion...' : 'Generate Suggestion'}
                    </Button>

                    {aiResult && (
                      <div className="space-y-3 pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                        <div className="p-2.5 rounded-lg bg-[#F8FBFF] dark:bg-[#0F172A] border border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs">
                          <div className="text-[10px] font-semibold text-[#52637A] dark:text-[#7DD3FC] mb-1">Original</div>
                          <p className="text-[#334155] dark:text-[#7DD3FC] whitespace-pre-line">
                            {aiResult.original || '(Generated from profile context)'}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#06B6D4]/6 border border-[#06B6D4]/50 text-xs">
                          <div className="text-[10px] font-semibold text-[#0284C7] dark:text-[#7DD3FC] mb-1">
                            Suggested edit
                          </div>
                          <p className="text-[#0B1120] dark:text-white whitespace-pre-line">
                            {aiResult.suggestion}
                          </p>
                          <p className="mt-2 text-[11px] text-[#52637A] dark:text-[#7DD3FC]">{aiResult.rationale}</p>
                          {aiResult.caution && (
                            <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                              {aiResult.caution}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={applyAISuggestion} className="flex-1 justify-center">
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setAiResult(null)}>
                            Discard
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {rightTab === 'design' && (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold">Templates (20)</span>
                        <div className="flex gap-1 text-[10px]">
                          {(['All', 'ATS', 'Creative'] as const).map((f) => (
                            <button
                              key={f}
                              onClick={() => setTplFilter(f)}
                              className={`px-2 py-0.5 rounded cursor-pointer ${
                                tplFilter === f
                                  ? 'bg-[#0284C7] text-white'
                                  : 'bg-[#E2E8F2]/65 dark:bg-[#162036] text-[#52637A] dark:text-[#7DD3FC]'
                              }`}
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
                        {filteredTemplates.map((tpl) => {
                          const selected = activeResume.style.templateId === tpl.id;
                          return (
                            <button
                              key={tpl.id}
                              onClick={() =>
                                updateStyle({
                                  templateId: tpl.id,
                                  accentColor: tpl.defaultAccent,
                                  fontFamily: tpl.defaultFont,
                                })
                              }
                              className={`text-left p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                                selected
                                  ? 'border-[#0284C7] bg-[#06B6D4]/10'
                                  : 'border-[#C8D6E8]/85 dark:border-[#1E2D4A] hover:bg-[#F8FBFF] dark:hover:bg-[#0F172A]'
                              }`}
                            >
                              <div className="font-medium flex items-center justify-between gap-2">
                                <span>{tpl.name}</span>
                                <span className="text-[10px] text-[#475569] dark:text-[#22D3EE]">
                                  {tpl.atsOptimized ? 'ATS' : 'Visual'}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                      <div>
                        <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">Accent color</label>
                        <div className="flex flex-wrap gap-2">
                          {ACCENT_SWATCHES.map((color) => (
                            <button
                              key={color}
                              onClick={() => updateStyle({ accentColor: color })}
                              className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                                activeResume.style.accentColor === color ? 'border-[#22D3EE] scale-110' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: color }}
                              aria-label={`Select color ${color}`}
                            />
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">Font family</label>
                        <Select
                          value={activeResume.style.fontFamily}
                          onChange={(e) => updateStyle({ fontFamily: e.target.value as ResumeStyleSettings['fontFamily'] })}
                          className="h-8 text-xs"
                        >
                          <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                          <option value="Inter">Inter</option>
                          <option value="Georgia">Georgia (Serif)</option>
                          <option value="JetBrains Mono">JetBrains Mono</option>
                        </Select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">Font size</label>
                          <Select
                            value={activeResume.style.fontSize}
                            onChange={(e) => updateStyle({ fontSize: e.target.value as ResumeStyleSettings['fontSize'] })}
                            className="h-8 text-xs"
                          >
                            <option value="sm">Compact</option>
                            <option value="md">Standard</option>
                            <option value="lg">Large</option>
                          </Select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">Spacing</label>
                          <Select
                            value={activeResume.style.lineSpacing}
                            onChange={(e) => updateStyle({ lineSpacing: e.target.value as ResumeStyleSettings['lineSpacing'] })}
                            className="h-8 text-xs"
                          >
                            <option value="compact">Tight</option>
                            <option value="normal">Normal</option>
                            <option value="relaxed">Relaxed</option>
                          </Select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">Margins</label>
                          <Select
                            value={activeResume.style.margins}
                            onChange={(e) => updateStyle({ margins: e.target.value as ResumeStyleSettings['margins'] })}
                            className="h-8 text-xs"
                          >
                            <option value="narrow">Narrow</option>
                            <option value="normal">Normal</option>
                            <option value="wide">Wide</option>
                          </Select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">Page size</label>
                          <Select
                            value={activeResume.style.pageSize}
                            onChange={(e) => updateStyle({ pageSize: e.target.value as ResumeStyleSettings['pageSize'] })}
                            className="h-8 text-xs"
                          >
                            <option value="A4">A4</option>
                            <option value="LETTER">US Letter</option>
                          </Select>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {rightTab === 'versions' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC]">Save named snapshot</label>
                      <Input
                        value={versionLabel}
                        onChange={(e) => setVersionLabel(e.target.value)}
                        placeholder="e.g., Tailored for Stripe"
                        className="h-8 text-xs"
                      />
                      <Button
                        size="sm"
                        className="w-full justify-center"
                        onClick={() => {
                          saveResumeVersion(activeResume.id, versionLabel.trim());
                          setVersionLabel('');
                          toast('Version snapshot saved', 'success');
                        }}
                      >
                        Save Snapshot
                      </Button>
                    </div>
                    <div className="space-y-2 pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                      <div className="text-xs font-semibold">Saved history</div>
                      {activeResume.versions.length === 0 ? (
                        <p className="text-xs text-[#52637A] dark:text-[#7DD3FC]">No snapshots saved yet.</p>
                      ) : (
                        activeResume.versions.map((ver) => (
                          <div
                            key={ver.id}
                            className="p-2.5 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium truncate">{ver.label}</div>
                              <div className="text-[11px] text-[#475569] dark:text-[#22D3EE]">{formatRelativeTime(ver.createdAt)}</div>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                restoreResumeVersion(activeResume.id, ver.id);
                                toast(`Restored "${ver.label}"`);
                              }}
                              disabled={ver.sections.length === 0}
                            >
                              Restore
                            </Button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </>
        )}
      </div>

      <Modal
        open={newSectionModal}
        onClose={() => setNewSectionModal(false)}
        title="Add custom section"
        size="sm"
      >
        <div className="space-y-4">
          <Input
            value={newSectionLabel}
            onChange={(e) => setNewSectionLabel(e.target.value)}
            placeholder="e.g., Open Source, Speaking, Awards"
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setNewSectionModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddCustomSection}>Add Section</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
