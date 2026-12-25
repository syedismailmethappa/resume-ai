import React, { useState } from 'react';
import mammoth from 'mammoth';
import { Download, Sliders, Trash2, Upload, Wand2 } from 'lucide-react';
import { Button, Input, ScoreRing, Select, Surface, Textarea, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import {
  DEFAULT_ATS_WEIGHTS,
  resumeToPlainText,
  runDeterministicATS,
} from '@/src/lib/atsEngine';
import { api, getApiErrorMessage } from '@/src/lib/api';
import { exportATSReportPDF } from '@/src/lib/exporters';
import { formatRelativeTime, uid } from '@/src/lib/utils';
import type { ATSAnalysisRecord, ATSCategoryWeights } from '@/src/types';

export function ATSIntelligence() {
  const { resumes, atsHistory, addATSRecord, deleteATSRecord, updateResume } = useAppStore();
  const { toast } = useToast();

  const [inputMode, setInputMode] = useState<'saved' | 'paste' | 'upload'>('saved');
  const [selectedResumeId, setSelectedResumeId] = useState(resumes[0]?.id || '');
  const [pastedText, setPastedText] = useState('');
  const [uploadedName, setUploadedName] = useState('');
  const [extracting, setExtracting] = useState(false);

  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [showWeights, setShowWeights] = useState(false);
  const [weights, setWeights] = useState<ATSCategoryWeights>(DEFAULT_ATS_WEIGHTS);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeResult, setActiveResult] = useState<ATSAnalysisRecord | null>(atsHistory[0] || null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setErrorMsg('File exceeds the 5 MB limit. Please upload a smaller PDF or DOCX file.');
      return;
    }

    const lower = file.name.toLowerCase();
    setExtracting(true);
    try {
      if (lower.endsWith('.docx')) {
        const buffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer: buffer });
        setPastedText(result.value.trim());
        setUploadedName(file.name);
        toast(`Extracted text from ${file.name}`, 'success');
      } else if (lower.endsWith('.pdf')) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const out = String(reader.result || '');
            resolve(out.includes(',') ? out.split(',')[1] : out);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const { data } = await api.post('/ai/extract-pdf/', {
          base64,
          mimeType: 'application/pdf',
          fileName: file.name,
        });
        setPastedText(data.text || '');
        setUploadedName(file.name);
        toast(`Extracted text from ${file.name}`, 'success');
      } else if (lower.endsWith('.txt')) {
        const txt = await file.text();
        setPastedText(txt.trim());
        setUploadedName(file.name);
      } else {
        setErrorMsg('Unsupported format. Upload a .pdf, .docx, or .txt resume file.');
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    } finally {
      setExtracting(false);
    }
  };

  const runAnalysis = async () => {
    setErrorMsg('');
    const savedResume = resumes.find((r) => r.id === selectedResumeId);
    const resumeText =
      inputMode === 'saved'
        ? savedResume
          ? resumeToPlainText(savedResume)
          : ''
        : pastedText.trim();
    const sourceName =
      inputMode === 'saved'
        ? savedResume?.title || 'Saved Resume'
        : uploadedName || 'Pasted Resume';

    if (!resumeText.trim()) {
      setErrorMsg('Provide a resume by selecting a saved draft, uploading a file, or pasting text.');
      return;
    }

    setAnalyzing(true);
    try {
      const det = runDeterministicATS(resumeText, jobTitle || 'Target Role', jobDescription, weights);

      let aiExtras = {
        executiveSummary: 'Deterministic keyword and structural audit completed.',
        criticalIssues: det.localIssues,
        improvementSuggestions: [
          'Review missing job keywords and include only those that genuinely match your experience.',
          'Ensure bullets begin with clear action verbs and verifiable scope.',
        ],
        sectionFeedback: [] as Array<{ section: string; status: string; note: string }>,
        jobComparisons: [] as Array<{ requirement: string; alignment: string; evidence: string }>,
        proposedRewrite: '',
      };

      try {
        const { data } = await api.post('/ai/ats-analyze/', {
          resumeText,
          jobTitle: jobTitle || 'Target Role',
          jobDescription,
          deterministicSummary: det,
        });
        aiExtras = {
          executiveSummary: data.executiveSummary || aiExtras.executiveSummary,
          criticalIssues: Array.from(new Set([...(data.criticalIssues || []), ...det.localIssues])).slice(0, 8),
          improvementSuggestions: data.improvementSuggestions || aiExtras.improvementSuggestions,
          sectionFeedback: data.sectionFeedback || [],
          jobComparisons: data.jobComparisons || [],
          proposedRewrite: data.proposedRewrite || '',
        };
      } catch (aiErr) {
        toast(`Deterministic audit saved. AI recommendations unavailable: ${getApiErrorMessage(aiErr)}`, 'error');
      }

      const record: ATSAnalysisRecord = {
        id: uid('ats'),
        createdAt: new Date().toISOString(),
        resumeId: inputMode === 'saved' ? savedResume?.id : undefined,
        sourceName,
        jobTitle: jobTitle.trim() || 'General Review',
        jobDescription,
        overallScore: det.overallScore,
        weights: det.normalizedWeights,
        categories: det.categories,
        matchedKeywords: det.matchedKeywords,
        missingKeywords: det.missingKeywords,
        criticalIssues: aiExtras.criticalIssues,
        improvementSuggestions: aiExtras.improvementSuggestions,
        sectionFeedback: aiExtras.sectionFeedback,
        jobComparisons: aiExtras.jobComparisons,
        executiveSummary: aiExtras.executiveSummary,
        proposedRewrite: aiExtras.proposedRewrite,
        resumeSnapshot: resumeText.slice(0, 6000),
      };

      addATSRecord(record);
      setActiveResult(record);
    } finally {
      setAnalyzing(false);
    }
  };

  const applyProposedRewrite = () => {
    if (!activeResult?.proposedRewrite || !activeResult.resumeId) {
      toast('Select a saved resume record to apply summary rewrite.', 'error');
      return;
    }
    updateResume(activeResult.resumeId, (r) => ({
      ...r,
      sections: r.sections.map((s) =>
        s.type === 'summary' ? { ...s, textContent: activeResult.proposedRewrite } : s
      ),
    }));
    toast('Updated summary in your saved resume.', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">ATS Intelligence</h1>
          <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
            Combine transparent deterministic checks with AI recommendations. Scores are estimates—different employers use different systems.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowWeights((v) => !v)}>
          <Sliders className="w-4 h-4" />
          Configure Weights
        </Button>
      </div>

      {/* Configurable Weights Drawer */}
      {showWeights && (
        <Surface className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Scoring weights (auto-normalized to 100%)</h2>
            <button
              onClick={() => setWeights(DEFAULT_ATS_WEIGHTS)}
              className="text-xs text-[#0284C7] dark:text-[#7DD3FC] hover:underline cursor-pointer"
            >
              Reset defaults
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {(
              [
                ['keywords', 'Keyword Coverage'],
                ['skills', 'Skills Alignment'],
                ['experience', 'Experience Relevance'],
                ['structure', 'Structure'],
                ['readability', 'Readability'],
                ['education', 'Education'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <div className="flex justify-between mb-1">
                  <span>{label}</span>
                  <span className="font-mono-code">{weights[key]}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={weights[key]}
                  onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })}
                  className="w-full accent-[#0284C7]"
                />
              </div>
            ))}
          </div>
        </Surface>
      )}

      {/* Input Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6 space-y-4">
          <div className="grid grid-cols-3 p-1 rounded-lg bg-[#E2E8F2]/65 dark:bg-[#0A1020] border border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs font-medium">
            {[
              { id: 'saved', label: 'Saved Resume' },
              { id: 'upload', label: 'Upload File' },
              { id: 'paste', label: 'Paste Text' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setInputMode(tab.id as 'saved' | 'paste' | 'upload')}
                className={`py-1.5 rounded-md cursor-pointer ${
                  inputMode === tab.id
                    ? 'bg-[#F8FBFF] dark:bg-[#162036] text-[#0B1120] dark:text-white shadow-sm'
                    : 'text-[#52637A] dark:text-[#7DD3FC]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {inputMode === 'saved' && (
            <div>
              <label className="block text-xs font-medium mb-1.5">Select saved resume</label>
              <Select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
              >
                {resumes.length === 0 && <option value="">No resumes available</option>}
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </Select>
            </div>
          )}

          {inputMode === 'upload' && (
            <div className="space-y-3">
              <label className="flex flex-col items-center justify-center p-6 rounded-lg border border-dashed border-[#94A3B8]/70 dark:border-[#283B60] bg-[#F8FBFF] dark:bg-[#0A1020] cursor-pointer hover:border-[#0284C7] transition-colors">
                <Upload className="w-5 h-5 text-[#475569] dark:text-[#22D3EE] mb-2" />
                <span className="text-xs font-medium">
                  {extracting ? 'Extracting text...' : uploadedName || 'Click to upload PDF, DOCX, or TXT (max 5 MB)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              {pastedText && (
                <Textarea
                  rows={4}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  className="text-xs"
                />
              )}
            </div>
          )}

          {inputMode === 'paste' && (
            <div>
              <label className="block text-xs font-medium mb-1.5">Resume plain text</label>
              <Textarea
                rows={6}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste your complete resume text here..."
                className="text-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1.5">Target job title</label>
            <Input
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g., Full Stack Software Engineer"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">Job description</label>
            <Textarea
              rows={5}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job posting requirements, skills, and experience expectations..."
              className="text-xs"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <Button onClick={runAnalysis} disabled={analyzing || extracting} className="w-full justify-center">
            {analyzing ? 'Analyzing alignment...' : 'Run ATS Analysis'}
          </Button>
        </Surface>

        {/* Results Dashboard */}
        <div className="lg:col-span-7 space-y-6">
          {!activeResult ? (
            <Surface className="p-12 text-center">
              <h2 className="text-base font-semibold">No analysis selected</h2>
              <p className="mt-1 text-sm text-[#52637A] dark:text-[#7DD3FC]">
                Select a resume, paste a target job description, and run your first ATS check.
              </p>
            </Surface>
          ) : (
            <Surface className="p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                <div className="flex items-center gap-5">
                  <ScoreRing score={activeResult.overallScore} size={104} strokeWidth={9} label="Estimated" />
                  <div>
                    <h2 className="text-lg font-semibold">{activeResult.jobTitle}</h2>
                    <p className="text-xs text-[#52637A] dark:text-[#CBD5E1] mt-0.5">
                      {activeResult.sourceName} · {formatRelativeTime(activeResult.createdAt)}
                    </p>
                    <p className="mt-2 text-xs text-[#334155] dark:text-[#CBD5E1] max-w-md leading-relaxed">
                      {activeResult.executiveSummary}
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => exportATSReportPDF(activeResult)}>
                  <Download className="w-3.5 h-3.5" />
                  PDF Report
                </Button>
              </div>

              {/* Category Breakdown */}
              <div className="grid sm:grid-cols-2 gap-4">
                {activeResult.categories.map((cat) => (
                  <div key={cat.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">
                        {cat.label} <span className="text-[#475569] dark:text-[#22D3EE]">({cat.weight}%)</span>
                      </span>
                      <span className="font-mono-code font-semibold">{cat.score}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#E2E8F2] dark:bg-[#162036] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#06B6D4] to-[#6366F1]"
                        style={{ width: `${cat.score}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#52637A] dark:text-[#CBD5E1]">{cat.details}</p>
                  </div>
                ))}
              </div>

              {/* Keywords */}
              <div className="grid sm:grid-cols-2 gap-5 pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                <div>
                  <h3 className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
                    Matched keywords ({activeResult.matchedKeywords.length})
                  </h3>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                    {activeResult.matchedKeywords.length > 0
                      ? activeResult.matchedKeywords.join(' · ')
                      : 'No keywords matched yet.'}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-amber-600 dark:text-amber-400 mb-2">
                    Missing keywords ({activeResult.missingKeywords.length})
                  </h3>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                    {activeResult.missingKeywords.length > 0
                      ? activeResult.missingKeywords.join(' · ')
                      : 'No critical keyword gaps detected.'}
                  </p>
                </div>
              </div>

              {/* Issues & Suggestions */}
              <div className="grid sm:grid-cols-2 gap-5 pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                <div>
                  <h3 className="text-xs font-semibold mb-2">Critical issues</h3>
                  <ul className="space-y-1.5 text-xs text-[#334155] dark:text-[#CBD5E1]">
                    {activeResult.criticalIssues.length > 0 ? (
                      activeResult.criticalIssues.map((i, idx) => <li key={idx}>• {i}</li>)
                    ) : (
                      <li>No major structural issues found.</li>
                    )}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold mb-2">Improvement suggestions</h3>
                  <ul className="space-y-1.5 text-xs text-[#334155] dark:text-[#CBD5E1]">
                    {activeResult.improvementSuggestions.map((i, idx) => (
                      <li key={idx}>• {i}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Job Requirement Comparison */}
              {activeResult.jobComparisons.length > 0 && (
                <div className="pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                  <h3 className="text-xs font-semibold mb-2">Job requirement comparison</h3>
                  <div className="divide-y divide-[#C8D6E8]/75 dark:divide-[#1E2D4A] text-xs">
                    {activeResult.jobComparisons.map((row, idx) => (
                      <div key={idx} className="py-2 grid sm:grid-cols-12 gap-2">
                        <div className="sm:col-span-5 font-medium">{row.requirement}</div>
                        <div className="sm:col-span-2 text-[#52637A] dark:text-[#7DD3FC]">{row.alignment}</div>
                        <div className="sm:col-span-5 text-[#52637A] dark:text-[#CBD5E1]">{row.evidence}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Fix With AI Summary Proposal */}
              {activeResult.proposedRewrite && (
                <div className="p-4 rounded-lg border border-[#06B6D4]/40 bg-[#06B6D4]/6 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0284C7] dark:text-[#7DD3FC] inline-flex items-center gap-1.5">
                      <Wand2 className="w-3.5 h-3.5" />
                      Fix With AI · Proposed Summary Rewrite
                    </span>
                    {activeResult.resumeId && (
                      <Button size="sm" onClick={applyProposedRewrite}>
                        Approve &amp; Apply
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-[#334155] dark:text-[#E2E8F0] leading-relaxed">
                    {activeResult.proposedRewrite}
                  </p>
                  <p className="text-[11px] text-[#52637A] dark:text-[#7DD3FC]">
                    Never adds false skills or experience. Verify wording before applying.
                  </p>
                </div>
              )}
            </Surface>
          )}

          {/* Analysis History */}
          {atsHistory.length > 0 && (
            <Surface className="p-5">
              <h3 className="text-sm font-semibold mb-3">Analysis history</h3>
              <div className="divide-y divide-[#C8D6E8]/75 dark:divide-[#1E2D4A]">
                {atsHistory.map((rec) => (
                  <div
                    key={rec.id}
                    className={`py-2.5 flex items-center justify-between gap-3 text-xs cursor-pointer ${
                      activeResult?.id === rec.id ? 'text-[#0284C7] dark:text-[#7DD3FC]' : ''
                    }`}
                    onClick={() => setActiveResult(rec)}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{rec.jobTitle}</div>
                      <div className="text-[11px] text-[#52637A] dark:text-[#7DD3FC] truncate">
                        {rec.sourceName} · {formatRelativeTime(rec.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-code font-semibold">{rec.overallScore}/100</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteATSRecord(rec.id);
                          if (activeResult?.id === rec.id) setActiveResult(null);
                        }}
                        className="text-[#475569] dark:text-[#22D3EE] hover:text-red-500 cursor-pointer"
                        aria-label="Delete record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Surface>
          )}
        </div>
      </div>
    </div>
  );
}
