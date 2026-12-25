import React from 'react';
import type { Resume, ResumeSection, ResumeTemplateId } from '@/src/types';
import { getTemplateSpec } from '@/src/data/templates';
import { cn } from '@/src/lib/utils';

interface ResumeDocumentProps {
  resume: Resume;
  templateOverride?: ResumeTemplateId;
  id?: string;
  compact?: boolean;
}

const FONT_MAP: Record<string, string> = {
  Inter: '"Inter", system-ui, sans-serif',
  'Plus Jakarta Sans': '"Plus Jakarta Sans", system-ui, sans-serif',
  Georgia: 'Georgia, Cambria, "Times New Roman", serif',
  'JetBrains Mono': '"JetBrains Mono", ui-monospace, monospace',
};

const SIDEBAR_TYPES = new Set(['skills', 'languages', 'certifications', 'links', 'education', 'achievements']);

export function ResumeDocument({ resume, templateOverride, id, compact = false }: ResumeDocumentProps) {
  const templateId = templateOverride || resume.style.templateId;
  const spec = getTemplateSpec(templateId);
  const accent = resume.style.accentColor || spec.defaultAccent;
  const fontFamily = FONT_MAP[templateOverride ? spec.defaultFont : resume.style.fontFamily] || FONT_MAP.Inter;

  const baseTextClass =
    resume.style.fontSize === 'sm'
      ? 'text-[9.5px]'
      : resume.style.fontSize === 'lg'
      ? 'text-[11.5px]'
      : 'text-[10.5px]';

  const leadingClass =
    resume.style.lineSpacing === 'compact'
      ? 'leading-[1.3]'
      : resume.style.lineSpacing === 'relaxed'
      ? 'leading-[1.65]'
      : 'leading-[1.45]';

  const padClass = compact
    ? 'p-5'
    : resume.style.margins === 'narrow'
    ? 'p-7'
    : resume.style.margins === 'wide'
    ? 'p-12'
    : 'p-10';

  const visibleSections = resume.sections.filter((s) => s.visible);
  const p = resume.personal;
  const contactParts = [p.email, p.phone, p.location, p.linkedin, p.github, p.website].filter(Boolean);

  const renderSectionHeading = (label: string, onDark = false) => {
    const color = onDark ? '#ffffff' : accent;
    if (spec.headingStyle === 'filled-strip' && !onDark) {
      return (
        <h3
          className="px-2 py-1 mb-2 text-[9.5px] font-bold tracking-[0.1em] uppercase"
          style={{ backgroundColor: `${accent}14`, color }}
        >
          {label}
        </h3>
      );
    }
    if (spec.headingStyle === 'caps-rule' && !onDark) {
      return (
        <div className="flex items-center gap-2 mb-2">
          <h3 className="text-[9.5px] font-bold tracking-[0.12em] uppercase whitespace-nowrap" style={{ color }}>
            {label}
          </h3>
          <div className="h-px flex-1" style={{ backgroundColor: `${accent}44` }} />
        </div>
      );
    }
    if (spec.headingStyle === 'left-bar' && !onDark) {
      return (
        <h3
          className="mb-2 pl-2 text-[10px] font-bold tracking-[0.08em] uppercase border-l-2"
          style={{ borderColor: accent, color }}
        >
          {label}
        </h3>
      );
    }
    if (spec.headingStyle === 'dotted' && !onDark) {
      return (
        <h3
          className="mb-2 pb-1 text-[10px] font-semibold tracking-[0.12em] uppercase border-b border-dotted"
          style={{ borderColor: `${accent}66`, color }}
        >
          {label}
        </h3>
      );
    }
    if (spec.headingStyle === 'plain') {
      return (
        <h3 className="mb-2 text-[9.5px] font-bold tracking-[0.12em] uppercase" style={{ color }}>
          {label}
        </h3>
      );
    }
    return (
      <h3
        className="mb-2 pb-1 text-[9.5px] font-bold tracking-[0.1em] uppercase border-b"
        style={{ borderColor: onDark ? 'rgba(255,255,255,0.28)' : `${accent}55`, color }}
      >
        {label}
      </h3>
    );
  };

  const renderSectionBody = (sec: ResumeSection, onDark = false) => {
    const isTimeline = spec.layout === 'timeline' && (sec.type === 'experience' || sec.type === 'education');
    return (
      <div
        key={sec.id}
        className={cn(
          'mb-4',
          spec.layout === 'boxed-sections' && !onDark && 'p-3 border border-slate-200 rounded-md'
        )}
      >
        {renderSectionHeading(sec.label, onDark)}
        {sec.textContent?.trim() && (
          <p className={cn('mb-2 whitespace-pre-line', onDark ? 'text-slate-200' : 'text-slate-700')}>
            {sec.textContent}
          </p>
        )}
        <div className={cn(isTimeline && 'border-l border-slate-300 pl-3 space-y-2.5')}>
          {sec.items.map((item) => (
            <div key={item.id} className="mb-2.5 last:mb-0 relative">
              {isTimeline && (
                <span
                  className="absolute -left-[16.5px] top-1.5 w-2 h-2 rounded-full"
                  style={{ backgroundColor: accent }}
                />
              )}
              <div className="flex items-baseline justify-between gap-3">
                <div className={cn('font-semibold', onDark ? 'text-white' : 'text-slate-900')}>
                  {item.title}
                </div>
                {(item.startDate || item.endDate) && (
                  <div className={cn('text-[9px] whitespace-nowrap shrink-0 tabular-nums', onDark ? 'text-slate-300' : 'text-slate-500')}>
                    {[item.startDate, item.endDate].filter(Boolean).join(' – ')}
                  </div>
                )}
              </div>
              {(item.subtitle || item.location) && (
                <div className={cn('text-[9.5px] mb-1', onDark ? 'text-slate-300' : 'text-slate-600')}>
                  {[item.subtitle, item.location].filter(Boolean).join(' · ')}
                </div>
              )}
              {item.bullets.length > 0 && (
                <ul className={cn('list-disc pl-4 space-y-0.5', onDark ? 'text-slate-200' : 'text-slate-700')}>
                  {item.bullets.filter((b) => b.trim()).map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              )}
              {item.url && (
                <div className="text-[9px] mt-0.5" style={{ color: onDark ? '#67e8f9' : accent }}>
                  {item.url}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const paperAspect = resume.style.pageSize === 'LETTER' ? 'min-h-[960px]' : 'min-h-[1050px]';

  // Sidebar layouts (left, left-dark, right)
  if (spec.layout === 'sidebar-left' || spec.layout === 'sidebar-left-dark' || spec.layout === 'sidebar-right') {
    const isDarkRail = spec.layout === 'sidebar-left-dark';
    const isRight = spec.layout === 'sidebar-right';
    const railSections = visibleSections.filter((s) => SIDEBAR_TYPES.has(s.type));
    const mainSections = visibleSections.filter((s) => !SIDEBAR_TYPES.has(s.type));

    const railNode = (
      <aside
        className={cn('w-[33%] shrink-0 p-6', isDarkRail ? 'text-white' : 'bg-slate-50 border-slate-200')}
        style={isDarkRail ? { backgroundColor: accent } : undefined}
      >
        <h1 className={cn('text-lg font-bold tracking-tight leading-tight', isDarkRail ? 'text-white' : 'text-slate-900')}>
          {p.fullName || 'Your Name'}
        </h1>
        {p.headline && (
          <p className={cn('mt-1 text-[10px] mb-4', isDarkRail ? 'text-slate-200' : 'text-slate-600')}>
            {p.headline}
          </p>
        )}
        <div className={cn('mb-5 text-[9px] space-y-1 break-words', isDarkRail ? 'text-slate-200' : 'text-slate-600')}>
          {contactParts.map((c, i) => (
            <div key={i}>{c}</div>
          ))}
        </div>
        {railSections.map((s) => renderSectionBody(s, isDarkRail))}
      </aside>
    );

    const mainNode = (
      <main className="flex-1 p-7">
        {mainSections.map((s) => renderSectionBody(s, false))}
      </main>
    );

    return (
      <div
        id={id}
        className={cn(
          'bg-white text-slate-900 w-full shadow-lg border border-slate-200 flex overflow-hidden',
          baseTextClass,
          leadingClass,
          !compact && paperAspect
        )}
        style={{ fontFamily }}
      >
        {isRight ? (
          <>
            {mainNode}
            {railNode}
          </>
        ) : (
          <>
            {railNode}
            {mainNode}
          </>
        )}
      </div>
    );
  }

  // Top banner layout
  if (spec.layout === 'top-banner') {
    return (
      <div
        id={id}
        className={cn(
          'bg-white text-slate-900 w-full shadow-lg border border-slate-200 overflow-hidden',
          baseTextClass,
          leadingClass,
          !compact && paperAspect
        )}
        style={{ fontFamily }}
      >
        <div className="px-9 py-7 text-white" style={{ backgroundColor: accent }}>
          <h1 className="text-2xl font-bold tracking-tight">{p.fullName || 'Your Name'}</h1>
          {p.headline && <p className="text-xs text-slate-200 mt-1">{p.headline}</p>}
          {contactParts.length > 0 && (
            <p className="text-[9.5px] text-slate-300 mt-3">{contactParts.join('  ·  ')}</p>
          )}
        </div>
        <div className={padClass}>
          {visibleSections.map((s) => renderSectionBody(s, false))}
        </div>
      </div>
    );
  }

  // Single-column, Split-header, Grid-meta, Editorial, Timeline, Boxed
  const centered = spec.headerAlign === 'center';
  return (
    <div
      id={id}
      className={cn(
        'bg-white text-slate-900 w-full shadow-lg border border-slate-200',
        padClass,
        baseTextClass,
        leadingClass,
        !compact && paperAspect
      )}
      style={{ fontFamily }}
    >
      {spec.layout === 'split-header' ? (
        <header
          className="flex items-start justify-between gap-6 pb-4 mb-5 border-b-2"
          style={{ borderColor: accent }}
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: accent }}>
              {p.fullName || 'Your Name'}
            </h1>
            {p.headline && <p className="text-xs text-slate-600 mt-0.5">{p.headline}</p>}
          </div>
          <div className="text-right text-[9.5px] text-slate-600 space-y-0.5 shrink-0">
            {contactParts.slice(0, 4).map((c, i) => (
              <div key={i}>{c}</div>
            ))}
          </div>
        </header>
      ) : spec.layout === 'grid-meta' ? (
        <header className="pb-4 mb-5 border-b border-slate-300">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && (
            <p className="text-xs font-medium mt-0.5" style={{ color: accent }}>
              {p.headline}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[9.5px] text-slate-600">
            {contactParts.map((c, i) => (
              <div key={i} className="truncate">
                {c}
              </div>
            ))}
          </div>
        </header>
      ) : (
        <header
          className={cn('pb-4 mb-5 border-b', centered && 'text-center')}
          style={{ borderColor: accent }}
        >
          <h1
            className={cn(
              'font-bold tracking-tight',
              spec.layout === 'editorial' ? 'text-[22px] tracking-[0.04em]' : 'text-2xl'
            )}
            style={{ color: spec.layout === 'single-minimal' ? '#0f172a' : accent }}
          >
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && <p className="text-xs text-slate-600 mt-1">{p.headline}</p>}
          {contactParts.length > 0 && (
            <p className="text-[9.5px] text-slate-500 mt-2">{contactParts.join('  ·  ')}</p>
          )}
        </header>
      )}

      <div>{visibleSections.map((s) => renderSectionBody(s, false))}</div>
    </div>
  );
}
