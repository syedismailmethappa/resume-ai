import { useState } from 'react';
import { Copy, Download, Eye, FileText, History, PenLine, Plus, Sparkles, Trash2 } from 'lucide-react';
import { saveAs } from 'file-saver';
import { Button, Input, Select, Surface, Textarea, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import { resumeToPlainText } from '@/src/lib/atsEngine';
import { exportCoverLetterDOCX, exportCoverLetterPDF } from '@/src/lib/exporters';
import { api, getApiErrorMessage } from '@/src/lib/api';
import { formatRelativeTime, uid } from '@/src/lib/utils';
import type { CoverLetter, CoverLetterVersion } from '@/src/types';

export function CoverLetters() {
  const { coverLetters, saveCoverLetter, deleteCoverLetter, resumes, accounts, currentUserId, incrementAIUsage } =
    useAppStore();
  const { toast } = useToast();
  const user = accounts.find((a) => a.id === currentUserId);

  const [selectedId, setSelectedId] = useState<string>(coverLetters[0]?.id || '');
  const active = coverLetters.find((c) => c.id === selectedId) || null;

  const [applicantName, setApplicantName] = useState(active?.applicantName || user?.profile.fullName || '');
  const [company, setCompany] = useState(active?.company || '');
  const [role, setRole] = useState(active?.role || '');
  const [tone, setTone] = useState<CoverLetter['tone']>(active?.tone || 'Professional');
  const [length, setLength] = useState<NonNullable<CoverLetter['length']>>(active?.length || 'Standard');
  const [relevantExperience, setRelevantExperience] = useState(active?.relevantExperience || '');
  const [jobDesc, setJobDesc] = useState(active?.jobDescription || '');
  const [content, setContent] = useState(active?.content || '');
  const [versions, setVersions] = useState<CoverLetterVersion[]>(active?.versions || []);
  const [resumeId, setResumeId] = useState(resumes[0]?.id || '');
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [generating, setGenerating] = useState(false);
  const [refiningAction, setRefiningAction] = useState<string | null>(null);

  const loadItem = (cl: CoverLetter) => {
    setSelectedId(cl.id);
    setApplicantName(cl.applicantName || user?.profile.fullName || '');
    setCompany(cl.company);
    setRole(cl.role);
    setTone(cl.tone);
    setLength(cl.length || 'Standard');
    setRelevantExperience(cl.relevantExperience || '');
    setJobDesc(cl.jobDescription || '');
    setContent(cl.content);
    setVersions(cl.versions || []);
  };

  const createNew = () => {
    setSelectedId('');
    setApplicantName(user?.profile.fullName || '');
    setCompany('');
    setRole('');
    setTone('Professional');
    setLength('Standard');
    setRelevantExperience('');
    setJobDesc('');
    setContent('');
    setVersions([]);
    setTab('edit');
  };

  const buildLetterObject = (idOverride?: string, nextVersions?: CoverLetterVersion[]): CoverLetter => ({
    id: idOverride || selectedId || uid('cl'),
    title: `${company.trim() || 'Company'} — ${role.trim() || 'Role'}`,
    company: company.trim(),
    role: role.trim(),
    applicantName: applicantName.trim(),
    relevantExperience: relevantExperience.trim(),
    jobDescription: jobDesc.trim(),
    length,
    tone,
    content,
    updatedAt: new Date().toISOString(),
    versions: nextVersions ?? versions,
  });

  const handleSave = () => {
    if (!company.trim() || !role.trim()) {
      toast('Enter both company and role.', 'error');
      return;
    }
    const letter = buildLetterObject();
    saveCoverLetter(letter);
    setSelectedId(letter.id);
    toast('Cover letter saved', 'success');
  };

  const saveSnapshot = () => {
    if (!content.trim()) {
      toast('Add content before saving a version snapshot.', 'error');
      return;
    }
    const snap: CoverLetterVersion = {
      id: uid('clv'),
      label: `Version ${versions.length + 1} (${tone})`,
      createdAt: new Date().toISOString(),
      content,
    };
    const nextVersions = [snap, ...versions].slice(0, 10);
    setVersions(nextVersions);
    if (company.trim() && role.trim()) {
      const letter = buildLetterObject(selectedId || uid('cl'), nextVersions);
      saveCoverLetter(letter);
      setSelectedId(letter.id);
    }
    toast('Saved version snapshot', 'success');
  };

  const handleGenerate = async () => {
    if (!company.trim() || !role.trim()) {
      toast('Enter company and target role first.', 'error');
      return;
    }
    setGenerating(true);
    try {
      const resume = resumes.find((r) => r.id === resumeId);
      const summaryParts = [
        applicantName ? `Applicant: ${applicantName}` : '',
        `Preferred length: ${length}`,
        relevantExperience ? `Highlighted experience: ${relevantExperience}` : '',
        resume ? resumeToPlainText(resume).slice(0, 3200) : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      const { data } = await api.post('/ai/cover-letter/', {
        company,
        role,
        tone,
        resumeSummary: summaryParts,
        jobDescription: jobDesc,
      });
      setContent(data.content || '');
      incrementAIUsage();
      toast('Draft generated. Review carefully to confirm every detail.', 'success');
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleRefine = async (action: string, label: string) => {
    if (!content.trim()) {
      toast('Write or generate a draft first.', 'error');
      return;
    }
    setRefiningAction(action);
    try {
      const { data } = await api.post('/ai/cover-letter-action/', {
        action,
        content,
        tone,
        role,
        company,
      });
      if (data?.content) {
        setContent(data.content);
        incrementAIUsage();
        toast(`${label} applied. Review before saving.`, 'success');
      }
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setRefiningAction(null);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      toast('Copied cover letter text', 'success');
    } catch {
      toast('Could not access clipboard.', 'error');
    }
  };

  const exportTxt = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    saveAs(blob, `cover-letter-${(company || 'draft').toLowerCase().replace(/\s+/g, '-')}.txt`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">AI Cover Letter Studio</h1>
          <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
            Generate, refine, preview, version, and export cover letters strictly grounded in your actual experience.
          </p>
        </div>
        <Button size="sm" onClick={createNew}>
          <Plus className="w-4 h-4" />
          New Letter
        </Button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Saved Letters + Version History */}
        <div className="lg:col-span-3 space-y-4">
          <Surface className="p-4 space-y-2">
            <div className="text-xs font-semibold text-[#52637A] dark:text-[#7DD3FC] px-2 pb-1">Saved letters</div>
            {coverLetters.length === 0 ? (
              <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] px-2 py-4">No saved cover letters yet.</p>
            ) : (
              coverLetters.map((cl) => (
                <div
                  key={cl.id}
                  onClick={() => loadItem(cl)}
                  className={`p-3 rounded-lg cursor-pointer flex items-start justify-between gap-2 text-xs ${
                    cl.id === selectedId
                      ? 'bg-[#06B6D4]/12 text-[#0369A1] dark:text-[#F1F5F9]'
                      : 'hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{cl.title}</div>
                    <div className="text-[11px] text-[#475569] dark:text-[#22D3EE] mt-0.5">{formatRelativeTime(cl.updatedAt)}</div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteCoverLetter(cl.id);
                      if (selectedId === cl.id) createNew();
                    }}
                    className="text-[#475569] dark:text-[#22D3EE] hover:text-red-500 cursor-pointer"
                    aria-label="Delete cover letter"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </Surface>

          <Surface className="p-4 space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[#52637A] dark:text-[#7DD3FC] inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Versions ({versions.length})
              </span>
              <button onClick={saveSnapshot} className="text-xs text-[#0284C7] dark:text-[#7DD3FC] hover:underline cursor-pointer">
                Snapshot
              </button>
            </div>
            {versions.length === 0 ? (
              <p className="text-[11px] text-[#52637A] dark:text-[#7DD3FC] px-1 py-2">Save snapshots to compare or restore earlier drafts.</p>
            ) : (
              <div className="space-y-1.5">
                {versions.map((v) => (
                  <div key={v.id} className="p-2 rounded border border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{v.label}</div>
                      <div className="text-[10px] text-[#475569] dark:text-[#22D3EE]">{formatRelativeTime(v.createdAt)}</div>
                    </div>
                    <button
                      onClick={() => {
                        setContent(v.content);
                        toast(`Restored ${v.label}`);
                      }}
                      className="text-[#0284C7] dark:text-[#7DD3FC] hover:underline shrink-0 cursor-pointer"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>

        {/* Workspace */}
        <Surface className="lg:col-span-9 p-6 space-y-5">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Applicant name</label>
              <Input
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                placeholder="Your full name"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Company name</label>
              <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Target company" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Job title</label>
              <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role title" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Selected resume</label>
              <Select value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>{r.title}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Preferred tone</label>
              <Select value={tone} onChange={(e) => setTone(e.target.value as CoverLetter['tone'])}>
                <option>Professional</option>
                <option>Concise</option>
                <option>Warm</option>
                <option>Technical</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Preferred length</label>
              <Select
                value={length}
                onChange={(e) => setLength(e.target.value as NonNullable<CoverLetter['length']>)}
              >
                <option value="Short">Short (~180 words)</option>
                <option value="Standard">Standard (~280 words)</option>
                <option value="Detailed">Detailed (~350 words)</option>
              </Select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Relevant experience to emphasize</label>
              <Textarea
                rows={2}
                value={relevantExperience}
                onChange={(e) => setRelevantExperience(e.target.value)}
                placeholder="Key projects, achievements, or stack alignment..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Job description highlights</label>
              <Textarea
                rows={2}
                value={jobDesc}
                onChange={(e) => setJobDesc(e.target.value)}
                placeholder="Paste role requirements or summary..."
              />
            </div>
          </div>

          {/* AI Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
            <Button size="sm" onClick={handleGenerate} disabled={generating}>
              <Sparkles className="w-3.5 h-3.5" />
              {generating ? 'Drafting...' : 'Generate Draft'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!!refiningAction || !content.trim()}
              onClick={() => handleRefine('Rewrite professionally while preserving all factual claims.', 'Professional rewrite')}
            >
              {refiningAction?.startsWith('Rewrite') ? 'Working...' : 'Rewrite Professionally'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!!refiningAction || !content.trim()}
              onClick={() => handleRefine('Shorten cleanly by about 25% without dropping key facts.', 'Shorten')}
            >
              Shorten
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!!refiningAction || !content.trim()}
              onClick={() => handleRefine('Expand slightly with clearer structure and rationale without inventing facts.', 'Expand')}
            >
              Expand
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!!refiningAction || !content.trim()}
              onClick={() => handleRefine(`Adjust the tone to be ${tone.toLowerCase()} and natural.`, `Tone: ${tone}`)}
            >
              Adjust Tone ({tone})
            </Button>
          </div>

          {/* Mode switch + Save/Export toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-lg bg-[#E2E8F2]/65 dark:bg-[#0A1020] border border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs">
              <button
                onClick={() => setTab('edit')}
                className={`px-3 py-1 rounded inline-flex items-center gap-1.5 cursor-pointer ${
                  tab === 'edit' ? 'bg-[#F8FBFF] dark:bg-[#162036] font-medium shadow-sm' : 'text-[#52637A] dark:text-[#7DD3FC]'
                }`}
              >
                <PenLine className="w-3.5 h-3.5" />
                Editor
              </button>
              <button
                onClick={() => setTab('preview')}
                className={`px-3 py-1 rounded inline-flex items-center gap-1.5 cursor-pointer ${
                  tab === 'preview' ? 'bg-[#F8FBFF] dark:bg-[#162036] font-medium shadow-sm' : 'text-[#52637A] dark:text-[#7DD3FC]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Document Preview
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={handleSave}>Save</Button>
              <Button variant="outline" size="sm" onClick={handleCopy} disabled={!content.trim()}>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  exportCoverLetterPDF(buildLetterObject());
                  toast('Exported PDF', 'success');
                }}
                disabled={!content.trim()}
              >
                <FileText className="w-3.5 h-3.5" />
                PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await exportCoverLetterDOCX(buildLetterObject());
                  toast('Exported DOCX', 'success');
                }}
                disabled={!content.trim()}
              >
                <Download className="w-3.5 h-3.5" />
                DOCX
              </Button>
              <Button variant="ghost" size="sm" onClick={exportTxt} disabled={!content.trim()}>
                .txt
              </Button>
            </div>
          </div>

          {tab === 'edit' ? (
            <Textarea
              rows={15}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write or generate your tailored cover letter here..."
              className="text-sm leading-relaxed"
            />
          ) : (
            <div className="rounded-xl border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] text-[#0B1120] p-8 sm:p-12 shadow-sm min-h-[420px]">
              <div className="border-b border-[#C8D6E8]/85 pb-5 mb-6">
                <div className="font-display text-2xl font-bold tracking-tight">
                  {applicantName || user?.profile.fullName || 'Applicant Name'}
                </div>
                <div className="text-xs text-[#52637A] dark:text-[#7DD3FC] mt-1">
                  {company && role ? `Application for ${role} at ${company}` : 'Cover Letter Preview'}
                </div>
              </div>
              <div className="text-sm leading-7 whitespace-pre-wrap text-[#0B1120] dark:text-[#F1F5F9] max-w-2xl">
                {content || 'Start drafting or generate a cover letter to preview the formatted document.'}
              </div>
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}
