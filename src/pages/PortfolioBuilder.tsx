import { Download, EyeOff, Globe, ShieldCheck } from 'lucide-react';
import { Button, Input, Select, Surface, Textarea, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import { exportPortfolioZIP } from '@/src/lib/exporters';
import type { PortfolioThemeId } from '@/src/types';

const THEME_META: Array<{
  id: PortfolioThemeId;
  label: string;
  bg: string;
  card: string;
  text: string;
  muted: string;
  accent: string;
  border: string;
}> = [
  {
    id: 'minimal-developer',
    label: 'Minimal Developer',
    bg: '#ffffff',
    card: '#f8fafc',
    text: '#0f172a',
    muted: '#475569',
    accent: '#0f172a',
    border: '#e2e8f0',
  },
  {
    id: 'modern-professional',
    label: 'Modern Professional',
    bg: '#f8fafc',
    card: '#ffffff',
    text: '#0f172a',
    muted: '#475569',
    accent: '#4f46e5',
    border: '#e2e8f0',
  },
  {
    id: 'dark-technology',
    label: 'Dark Technology',
    bg: '#08090d',
    card: '#151821',
    text: '#f8fafc',
    muted: '#94a3b8',
    accent: '#22d3ee',
    border: '#252936',
  },
  {
    id: 'creative-designer',
    label: 'Creative Designer',
    bg: '#fafaf9',
    card: '#ffffff',
    text: '#1c1917',
    muted: '#57534e',
    accent: '#7c3aed',
    border: '#e7e5e4',
  },
  {
    id: 'corporate-executive',
    label: 'Corporate Executive',
    bg: '#f8fafc',
    card: '#ffffff',
    text: '#0f172a',
    muted: '#334155',
    accent: '#1e3a5f',
    border: '#cbd5e1',
  },
  {
    id: 'student-portfolio',
    label: 'Student Portfolio',
    bg: '#f8fafc',
    card: '#ffffff',
    text: '#0f172a',
    muted: '#475569',
    accent: '#0284c7',
    border: '#e2e8f0',
  },
];

export function PortfolioBuilder() {
  const { resumes, portfolio, updatePortfolio } = useAppStore();
  const { toast } = useToast();
  const resume =
    resumes.find((r) => r.id === portfolio.featuredResumeId) || resumes[0] || null;

  if (!resume) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-bold">AI Portfolio Builder</h1>
        <p className="mt-2 text-sm text-[#52637A] dark:text-[#7DD3FC]">Create a resume first to generate your personal portfolio website.</p>
      </div>
    );
  }

  const themeMeta = THEME_META.find((t) => t.id === portfolio.theme) || THEME_META[1];
  const expSec = resume.sections.find((s) => s.type === 'experience');
  const projSec = resume.sections.find((s) => s.type === 'projects');
  const skillsSec = resume.sections.find((s) => s.type === 'skills');
  const eduSec = resume.sections.find((s) => s.type === 'education');
  const certSec = resume.sections.find((s) => s.type === 'certifications');

  const visibleContacts = [
    portfolio.includeEmail ? resume.personal.email : '',
    portfolio.includePhone ? resume.personal.phone : '',
    portfolio.includeLocation ? resume.personal.location : '',
    resume.personal.github,
    resume.personal.linkedin,
    resume.personal.website,
  ].filter(Boolean);

  const handleExportZIP = async () => {
    try {
      await exportPortfolioZIP(portfolio, resume);
      toast('Exported sanitized HTML/CSS/JS ZIP bundle', 'success');
    } catch {
      toast('Could not generate ZIP export.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Portfolio Builder</h1>
          <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
            Choose from 6 responsive themes, configure privacy controls, and export a clean static HTML/CSS/JS ZIP archive.
          </p>
        </div>
        <Button size="sm" onClick={handleExportZIP}>
          <Download className="w-4 h-4" />
          Export ZIP Site
        </Button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Controls */}
        <Surface className="lg:col-span-4 p-5 space-y-5 h-fit">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">Source resume</label>
              <Select
                value={resume.id}
                onChange={(e) => updatePortfolio({ featuredResumeId: e.target.value })}
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>{r.title}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Portfolio theme</label>
              <Select
                value={portfolio.theme}
                onChange={(e) =>
                  updatePortfolio({ theme: e.target.value as PortfolioThemeId })
                }
              >
                {THEME_META.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Portfolio headline</label>
              <Input
                value={portfolio.headline}
                onChange={(e) => updatePortfolio({ headline: e.target.value })}
                placeholder={resume.personal.headline}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Short biography</label>
              <Textarea
                rows={3}
                value={portfolio.bio}
                onChange={(e) => updatePortfolio({ bio: e.target.value })}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] space-y-2 text-xs">
            <div className="font-semibold text-[#52637A] dark:text-[#7DD3FC]">Visible sections</div>
            {(
              [
                ['showProjects', 'Projects'],
                ['showExperience', 'Experience'],
                ['showSkills', 'Skills'],
                ['showEducation', 'Education'],
                ['showCertifications', 'Certifications'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={portfolio[key]}
                  onChange={(e) => updatePortfolio({ [key]: e.target.checked })}
                  className="accent-[#0284C7]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] space-y-2 text-xs">
            <div className="font-semibold text-[#52637A] dark:text-[#7DD3FC] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#7DD3FC]" />
              Privacy &amp; contact exposure
            </div>
            {(
              [
                ['includeEmail', 'Include email address in export'],
                ['includePhone', 'Include phone number in export'],
                ['includeLocation', 'Include city / location'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={portfolio[key]}
                  onChange={(e) => updatePortfolio({ [key]: e.target.checked })}
                  className="accent-[#0284C7]"
                />
                <span>{label}</span>
              </label>
            ))}

            <div className="mt-3 p-3 rounded-lg bg-[#F8FBFF] dark:bg-[#0A1020] border border-[#C8D6E8]/85 dark:border-[#1E2D4A] space-y-2">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={portfolio.publicEnabled}
                  onChange={(e) => updatePortfolio({ publicEnabled: e.target.checked })}
                  className="accent-[#0284C7] mt-0.5"
                />
                <span className="leading-snug">
                  Mark ready for public hosting (off by default — requires explicit confirmation)
                </span>
              </label>
              <div className="flex items-center gap-1.5 text-[11px] text-[#52637A] dark:text-[#7DD3FC]">
                {portfolio.publicEnabled ? (
                  <>
                    <Globe className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Static ZIP stays local until you choose a host.</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Private draft mode enabled.</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] space-y-2.5">
            <div className="text-xs font-semibold text-[#52637A] dark:text-[#7DD3FC]">SEO metadata</div>
            <div>
              <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">Page title</label>
              <Input
                value={portfolio.seoTitle}
                onChange={(e) => updatePortfolio({ seoTitle: e.target.value })}
                placeholder={`${resume.personal.fullName} — Portfolio`}
                className="text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#52637A] dark:text-[#7DD3FC] mb-1">Meta description</label>
              <Textarea
                rows={2}
                value={portfolio.seoDescription}
                onChange={(e) => updatePortfolio({ seoDescription: e.target.value })}
                placeholder="Brief search summary for your exported site..."
                className="text-xs"
              />
            </div>
          </div>
        </Surface>

        {/* Live Responsive Preview */}
        <div
          className="lg:col-span-8 rounded-xl border p-8 sm:p-10 shadow-sm space-y-8 transition-colors"
          style={{
            backgroundColor: themeMeta.bg,
            color: themeMeta.text,
            borderColor: themeMeta.border,
          }}
        >
          <header className="pb-6 border-b" style={{ borderColor: themeMeta.border }}>
            <div className="text-[11px] font-mono-code mb-2" style={{ color: themeMeta.muted }}>
              Theme preview · {themeMeta.label}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              {resume.personal.fullName || 'Your Name'}
            </h2>
            <p className="mt-1.5 text-sm font-semibold" style={{ color: themeMeta.accent }}>
              {portfolio.headline || resume.personal.headline}
            </p>
            <p className="mt-3 text-sm max-w-2xl leading-relaxed" style={{ color: themeMeta.muted }}>
              {portfolio.bio}
            </p>
            {visibleContacts.length > 0 && (
              <p className="mt-3 text-xs" style={{ color: themeMeta.muted }}>
                {visibleContacts.join(' · ')}
              </p>
            )}
          </header>

          {portfolio.showProjects && projSec && projSec.items.length > 0 && (
            <section className="space-y-3">
              <h3
                className="text-xs font-bold uppercase tracking-widest pb-1.5 border-b"
                style={{ color: themeMeta.accent, borderColor: themeMeta.border }}
              >
                Selected Projects
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {projSec.items.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-lg border space-y-1.5"
                    style={{ backgroundColor: themeMeta.card, borderColor: themeMeta.border }}
                  >
                    <div className="font-semibold text-sm">{item.title}</div>
                    {item.subtitle && (
                      <div className="text-xs" style={{ color: themeMeta.muted }}>
                        {item.subtitle}
                      </div>
                    )}
                    <ul className="mt-1 list-disc pl-4 text-xs space-y-0.5" style={{ color: themeMeta.muted }}>
                      {item.bullets.map((b, i) => <li key={i}>{b}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {portfolio.showExperience && expSec && expSec.items.length > 0 && (
            <section className="space-y-3">
              <h3
                className="text-xs font-bold uppercase tracking-widest pb-1.5 border-b"
                style={{ color: themeMeta.accent, borderColor: themeMeta.border }}
              >
                Experience
              </h3>
              {expSec.items.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-lg border"
                  style={{ backgroundColor: themeMeta.card, borderColor: themeMeta.border }}
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-semibold text-sm">{item.title}</span>
                    <span className="text-xs font-mono-code" style={{ color: themeMeta.muted }}>
                      {[item.startDate, item.endDate].filter(Boolean).join(' – ')}
                    </span>
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: themeMeta.muted }}>
                    {item.subtitle}
                  </div>
                  <ul className="mt-2 list-disc pl-5 text-xs space-y-0.5" style={{ color: themeMeta.muted }}>
                    {item.bullets.map((b, i) => <li key={i}>{b}</li>)}
                  </ul>
                </div>
              ))}
            </section>
          )}

          {portfolio.showSkills && skillsSec?.textContent && (
            <section className="space-y-2">
              <h3
                className="text-xs font-bold uppercase tracking-widest pb-1.5 border-b"
                style={{ color: themeMeta.accent, borderColor: themeMeta.border }}
              >
                Skills
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: themeMeta.muted }}>
                {skillsSec.textContent}
              </p>
            </section>
          )}

          {portfolio.showEducation && eduSec && eduSec.items.length > 0 && (
            <section className="space-y-2">
              <h3
                className="text-xs font-bold uppercase tracking-widest pb-1.5 border-b"
                style={{ color: themeMeta.accent, borderColor: themeMeta.border }}
              >
                Education
              </h3>
              {eduSec.items.map((item) => (
                <div key={item.id} className="text-xs">
                  <div className="font-semibold">{item.title}</div>
                  <div style={{ color: themeMeta.muted }}>
                    {[item.subtitle, item.endDate].filter(Boolean).join(' · ')}
                  </div>
                </div>
              ))}
            </section>
          )}

          {portfolio.showCertifications && certSec && certSec.items.length > 0 && (
            <section className="space-y-2">
              <h3
                className="text-xs font-bold uppercase tracking-widest pb-1.5 border-b"
                style={{ color: themeMeta.accent, borderColor: themeMeta.border }}
              >
                Certifications
              </h3>
              {certSec.items.map((item) => (
                <div key={item.id} className="text-xs">
                  <div className="font-semibold">{item.title}</div>
                  <div style={{ color: themeMeta.muted }}>{item.subtitle}</div>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
