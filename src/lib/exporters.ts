import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { saveAs } from 'file-saver';
import type {
  ATSAnalysisRecord,
  CoverLetter,
  InterviewSessionRecord,
  JobApplication,
  PortfolioConfig,
  Resume,
} from '@/src/types';
import { resumeToPlainText } from './atsEngine';
import { getTemplateSpec } from '@/src/data/templates';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function sanitizeFileName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'careerpilot-export';
}

export function exportResumeTXT(resume: Resume) {
  const text = resumeToPlainText(resume);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  saveAs(blob, `${sanitizeFileName(resume.title)}.txt`);
}

// Text-selectable vector PDF generated directly with jsPDF text primitives
export function exportResumePDF(resume: Resume) {
  const spec = getTemplateSpec(resume.style.templateId);
  const format = resume.style.pageSize === 'LETTER' ? 'letter' : 'a4';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginMap = { narrow: 32, normal: 46, wide: 60 };
  const margin = marginMap[resume.style.margins] || 46;
  const contentWidth = pageWidth - margin * 2;
  const [ar, ag, ab] = hexToRgb(resume.style.accentColor || spec.defaultAccent);

  const fontName =
    resume.style.fontFamily === 'Georgia'
      ? 'times'
      : resume.style.fontFamily === 'JetBrains Mono'
      ? 'courier'
      : 'helvetica';
  const baseSize = resume.style.fontSize === 'sm' ? 9 : resume.style.fontSize === 'lg' ? 10.5 : 9.75;
  const lineGap = resume.style.lineSpacing === 'compact' ? 1.2 : resume.style.lineSpacing === 'relaxed' ? 1.55 : 1.38;

  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  // Header
  const p = resume.personal;
  if (spec.layout === 'top-banner') {
    doc.setFillColor(ar, ag, ab);
    doc.rect(0, 0, pageWidth, 102, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont(fontName, 'bold');
    doc.setFontSize(22);
    doc.text(p.fullName || 'Your Name', margin, 44);
    doc.setFont(fontName, 'normal');
    doc.setFontSize(11);
    if (p.headline) doc.text(p.headline, margin, 64);
    doc.setFontSize(8.5);
    const contact = [p.email, p.phone, p.location, p.linkedin, p.github, p.website].filter(Boolean).join('  •  ');
    if (contact) doc.text(doc.splitTextToSize(contact, contentWidth), margin, 82);
    y = 128;
    doc.setTextColor(15, 23, 42);
  } else {
    const isCentered = spec.headerAlign === 'center';
    const xPos = isCentered ? pageWidth / 2 : margin;
    const alignOpt = isCentered ? { align: 'center' as const } : undefined;

    doc.setTextColor(ar, ag, ab);
    doc.setFont(fontName, 'bold');
    doc.setFontSize(21);
    doc.text(p.fullName || 'Your Name', xPos, y + 14, alignOpt);
    y += 28;

    if (p.headline) {
      doc.setTextColor(51, 65, 85);
      doc.setFont(fontName, 'normal');
      doc.setFontSize(11);
      doc.text(p.headline, xPos, y, alignOpt);
      y += 16;
    }

    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8.5);
    const contact = [p.email, p.phone, p.location, p.linkedin, p.github, p.website].filter(Boolean).join('  |  ');
    if (contact) {
      const wrapped = doc.splitTextToSize(contact, contentWidth);
      doc.text(wrapped, xPos, y, alignOpt);
      y += wrapped.length * 11 + 6;
    }
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(1.1);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;
  }

  // Sections
  for (const sec of resume.sections) {
    if (!sec.visible) continue;
    ensureSpace(44);

    if (spec.headingStyle === 'filled-strip') {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y - 10, contentWidth, 17, 'F');
      doc.setTextColor(ar, ag, ab);
      doc.setFont(fontName, 'bold');
      doc.setFontSize(9.5);
      doc.text(sec.label.toUpperCase(), margin + 6, y + 2);
      y += 18;
    } else {
      doc.setTextColor(ar, ag, ab);
      doc.setFont(fontName, 'bold');
      doc.setFontSize(10);
      doc.text(sec.label.toUpperCase(), margin, y);
      y += 5;
      if (spec.headingStyle !== 'plain') {
        doc.setDrawColor(ar, ag, ab);
        doc.setLineWidth(0.6);
        doc.line(margin, y, pageWidth - margin, y);
      }
      y += 12;
    }

    doc.setTextColor(30, 41, 59);
    doc.setFont(fontName, 'normal');
    doc.setFontSize(baseSize);

    if (sec.textContent?.trim()) {
      const lines = doc.splitTextToSize(sec.textContent.trim(), contentWidth);
      for (const ln of lines) {
        ensureSpace(baseSize * lineGap);
        doc.text(ln, margin, y);
        y += baseSize * lineGap;
      }
      y += 6;
    }

    for (const item of sec.items) {
      ensureSpace(28);
      doc.setFont(fontName, 'bold');
      doc.setFontSize(baseSize + 0.5);
      doc.setTextColor(15, 23, 42);
      doc.text(item.title || '', margin, y);

      const dateStr = [item.startDate, item.endDate].filter(Boolean).join(' – ');
      if (dateStr) {
        doc.setFont(fontName, 'normal');
        doc.setFontSize(baseSize - 0.8);
        doc.setTextColor(100, 116, 139);
        doc.text(dateStr, pageWidth - margin, y, { align: 'right' });
      }
      y += baseSize * lineGap;

      const sub = [item.subtitle, item.location].filter(Boolean).join(' · ');
      if (sub) {
        doc.setFont(fontName, 'italic');
        doc.setFontSize(baseSize - 0.3);
        doc.setTextColor(71, 85, 105);
        doc.text(sub, margin, y);
        y += baseSize * lineGap;
      }

      doc.setFont(fontName, 'normal');
      doc.setFontSize(baseSize);
      doc.setTextColor(30, 41, 59);
      for (const b of item.bullets) {
        if (!b.trim()) continue;
        const wrapped = doc.splitTextToSize(`•  ${b.trim()}`, contentWidth - 10);
        for (const ln of wrapped) {
          ensureSpace(baseSize * lineGap);
          doc.text(ln, margin + 8, y);
          y += baseSize * lineGap;
        }
      }
      y += 6;
    }
    y += 6;
  }

  doc.save(`${sanitizeFileName(resume.title)}.pdf`);
}

export async function exportResumeDOCX(resume: Resume) {
  const accent = (resume.style.accentColor || '#0f172a').replace('#', '');
  const p = resume.personal;

  const children: Paragraph[] = [
    new Paragraph({
      alignment: getTemplateSpec(resume.style.templateId).headerAlign === 'center'
        ? AlignmentType.CENTER
        : AlignmentType.LEFT,
      children: [new TextRun({ text: p.fullName || 'Your Name', bold: true, size: 36, color: accent })],
    }),
  ];

  if (p.headline) {
    children.push(
      new Paragraph({
        alignment: getTemplateSpec(resume.style.templateId).headerAlign === 'center'
          ? AlignmentType.CENTER
          : AlignmentType.LEFT,
        children: [new TextRun({ text: p.headline, size: 22, color: '475569' })],
      })
    );
  }

  const contact = [p.email, p.phone, p.location, p.linkedin, p.github, p.website].filter(Boolean).join('  |  ');
  if (contact) {
    children.push(
      new Paragraph({
        spacing: { after: 180 },
        alignment: getTemplateSpec(resume.style.templateId).headerAlign === 'center'
          ? AlignmentType.CENTER
          : AlignmentType.LEFT,
        border: { bottom: { color: accent, space: 6, style: BorderStyle.SINGLE, size: 6 } },
        children: [new TextRun({ text: contact, size: 18, color: '64748B' })],
      })
    );
  }

  for (const sec of resume.sections) {
    if (!sec.visible) continue;
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 80 },
        border: { bottom: { color: 'CBD5E1', space: 2, style: BorderStyle.SINGLE, size: 4 } },
        children: [new TextRun({ text: sec.label.toUpperCase(), bold: true, size: 20, color: accent })],
      })
    );

    if (sec.textContent?.trim()) {
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [new TextRun({ text: sec.textContent.trim(), size: 20 })],
        })
      );
    }

    for (const item of sec.items) {
      const dateStr = [item.startDate, item.endDate].filter(Boolean).join(' – ');
      children.push(
        new Paragraph({
          spacing: { before: 90, after: 20 },
          children: [
            new TextRun({ text: item.title, bold: true, size: 21 }),
            ...(dateStr ? [new TextRun({ text: `   (${dateStr})`, color: '64748B', size: 18 })] : []),
          ],
        })
      );
      const sub = [item.subtitle, item.location].filter(Boolean).join(' · ');
      if (sub) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: sub, italics: true, color: '475569', size: 19 })],
          })
        );
      }
      for (const b of item.bullets) {
        if (!b.trim()) continue;
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 30 },
            children: [new TextRun({ text: b.trim(), size: 19 })],
          })
        );
      }
    }
  }

  const wordDoc = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(wordDoc);
  saveAs(blob, `${sanitizeFileName(resume.title)}.docx`);
}

export function exportATSReportPDF(record: ATSAnalysisRecord) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  let y = 48;

  const line = (text: string, size = 10, bold = false, color: [number, number, number] = [30, 41, 59]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const wrapped = doc.splitTextToSize(text, w - 88);
    for (const ln of wrapped) {
      if (y > h - 48) {
        doc.addPage();
        y = 48;
      }
      doc.text(ln, 44, y);
      y += size * 1.4;
    }
  };

  line('CareerPilot AI — ATS Analysis Report', 18, true, [79, 70, 229]);
  y += 4;
  line(`Target Role: ${record.jobTitle}   |   Source: ${record.sourceName}`, 10, false, [100, 116, 139]);
  line(`Estimated Compatibility Score: ${record.overallScore} / 100`, 13, true, [15, 23, 42]);
  line(
    'Note: This score is a transparent estimate. Employers use different recruitment systems with varying rules.',
    8.5,
    false,
    [100, 116, 139]
  );
  y += 10;

  line('Executive Summary', 12, true, [15, 23, 42]);
  line(record.executiveSummary || 'No summary generated.', 9.5);
  y += 8;

  line('Category Breakdown', 12, true, [15, 23, 42]);
  for (const cat of record.categories) {
    line(`• ${cat.label}: ${cat.score}/100 (weight ${cat.weight}%) — ${cat.details}`, 9.5);
  }
  y += 8;

  line(`Matched Keywords (${record.matchedKeywords.length})`, 12, true, [22, 163, 74]);
  line(record.matchedKeywords.join(', ') || 'None detected.', 9.5);
  y += 6;

  line(`Missing Keywords (${record.missingKeywords.length})`, 12, true, [220, 38, 38]);
  line(record.missingKeywords.join(', ') || 'None missing.', 9.5);
  y += 8;

  line('Critical Issues', 12, true, [15, 23, 42]);
  for (const issue of record.criticalIssues) line(`• ${issue}`, 9.5);
  y += 8;

  line('Improvement Suggestions', 12, true, [15, 23, 42]);
  for (const sug of record.improvementSuggestions) line(`• ${sug}`, 9.5);

  doc.save(`ats-report-${sanitizeFileName(record.jobTitle)}.pdf`);
}

export function exportInterviewReportPDF(session: InterviewSessionRecord) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  let y = 48;

  const line = (text: string, size = 10, bold = false, color: [number, number, number] = [30, 41, 59]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const wrapped = doc.splitTextToSize(text, w - 88);
    for (const ln of wrapped) {
      if (y > h - 48) {
        doc.addPage();
        y = 48;
      }
      doc.text(ln, 44, y);
      y += size * 1.4;
    }
  };

  line('CareerPilot AI — Practice Interview Report', 18, true, [79, 70, 229]);
  line(`${session.config.mode} · ${session.config.jobRole} · ${session.config.experienceLevel}`, 10, false, [100, 116, 139]);
  line(`Overall Practice Score: ${session.report.overallScore} / 100`, 13, true, [15, 23, 42]);
  line(
    'Evaluation is based strictly on transcript content. CareerPilot AI does not infer emotions, honesty, personality, or hiring suitability.',
    8.5,
    false,
    [100, 116, 139]
  );
  y += 10;

  line(
    `Technical: ${session.report.technicalKnowledge}  |  Relevance: ${session.report.answerRelevance}  |  Clarity: ${session.report.communicationClarity}  |  Problem Solving: ${session.report.problemSolving}`,
    10,
    true
  );
  y += 8;

  line('STAR Method Analysis', 12, true);
  line(session.report.starAnalysis, 9.5);
  y += 8;

  line('Strengths', 12, true, [22, 163, 74]);
  for (const s of session.report.strengths) line(`• ${s}`, 9.5);
  y += 6;

  line('Areas for Improvement', 12, true, [217, 119, 6]);
  for (const s of session.report.improvements) line(`• ${s}`, 9.5);
  y += 8;

  line('Question-by-Question Feedback', 12, true);
  session.report.questionFeedback.forEach((qf, idx) => {
    line(`Q${idx + 1}: ${qf.question} (${qf.score}/100)`, 9.5, true);
    line(`Feedback: ${qf.feedback}`, 9);
    line(`Suggested direction: ${qf.suggestedAnswer}`, 9, false, [71, 85, 105]);
    y += 5;
  });

  line('Recommended Study Topics', 12, true);
  line(session.report.recommendedTopics.join(' · '), 9.5);
  y += 6;
  line('Next Practice Plan', 12, true);
  line(session.report.nextPlan, 9.5);

  doc.save(`interview-report-${sanitizeFileName(session.config.jobRole)}.pdf`);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function exportPortfolioZIP(config: PortfolioConfig, resume: Resume) {
  const expSec = resume.sections.find((s) => s.type === 'experience');
  const projSec = resume.sections.find((s) => s.type === 'projects');
  const skillsSec = resume.sections.find((s) => s.type === 'skills');
  const eduSec = resume.sections.find((s) => s.type === 'education');
  const certSec = resume.sections.find((s) => s.type === 'certifications');

  const themePalettes: Record<string, { bg: string; card: string; text: string; muted: string; accent: string }> = {
    'minimal-developer': { bg: '#ffffff', card: '#f8fafc', text: '#0f172a', muted: '#475569', accent: '#0f172a' },
    'modern-professional': { bg: '#f8fafc', card: '#ffffff', text: '#0f172a', muted: '#475569', accent: '#4f46e5' },
    'dark-technology': { bg: '#08090d', card: '#151821', text: '#f8fafc', muted: '#94a3b8', accent: '#22d3ee' },
    'creative-designer': { bg: '#fafaf9', card: '#ffffff', text: '#1c1917', muted: '#57534e', accent: '#7c3aed' },
    'corporate-executive': { bg: '#f8fafc', card: '#ffffff', text: '#0f172a', muted: '#334155', accent: '#1e3a5f' },
    'student-portfolio': { bg: '#f8fafc', card: '#ffffff', text: '#0f172a', muted: '#475569', accent: '#0284c7' },
  };
  const pal = themePalettes[config.theme] || themePalettes['modern-professional'];

  const contacts = [
    config.includeEmail ? resume.personal.email : '',
    config.includePhone ? resume.personal.phone : '',
    config.includeLocation ? resume.personal.location : '',
    resume.personal.github,
    resume.personal.linkedin,
    resume.personal.website,
  ]
    .filter((v): v is string => Boolean(v))
    .map(escapeHtml)
    .join(' · ');

  const css = `:root{--bg:${pal.bg};--card:${pal.card};--text:${pal.text};--muted:${pal.muted};--accent:${pal.accent}}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--text);line-height:1.6}
.container{max-width:900px;margin:0 auto;padding:56px 24px}
header{border-bottom:1px solid rgba(148,163,184,.28);padding-bottom:28px;margin-bottom:36px}
h1{font-size:2.5rem;margin:0 0 8px;letter-spacing:-.025em}
.headline{color:var(--accent);font-weight:600;margin-bottom:12px}
.meta{color:var(--muted);font-size:.92rem}
h2{font-size:.85rem;text-transform:uppercase;letter-spacing:.1em;color:var(--accent);margin:36px 0 14px;border-bottom:1px solid rgba(148,163,184,.25);padding-bottom:6px}
.card{background:var(--card);border:1px solid rgba(148,163,184,.24);border-radius:10px;padding:18px;margin-bottom:14px}
.row{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
ul{margin:8px 0 0;padding-left:18px;color:var(--muted)}
footer{margin-top:48px;padding-top:16px;border-top:1px solid rgba(148,163,184,.2);font-size:.82rem;color:var(--muted)}`;

  const js = `document.addEventListener('DOMContentLoaded',()=>{const y=document.getElementById('year');if(y)y.textContent=new Date().getFullYear();});`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(config.seoTitle || `${resume.personal.fullName} — Portfolio`)}</title>
  <meta name="description" content="${escapeHtml(config.seoDescription || config.bio)}" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="container">
    <header>
      <h1>${escapeHtml(resume.personal.fullName || 'Portfolio')}</h1>
      <div class="headline">${escapeHtml(config.headline || resume.personal.headline)}</div>
      <p>${escapeHtml(config.bio)}</p>
      <div class="meta">${contacts}</div>
    </header>
    ${config.showProjects && projSec?.items.length ? `<section><h2>Projects</h2>${projSec.items.map((i) => `<div class="card"><strong>${escapeHtml(i.title)}</strong><div class="meta">${escapeHtml(i.subtitle || '')}</div><ul>${i.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul></div>`).join('')}</section>` : ''}
    ${config.showExperience && expSec?.items.length ? `<section><h2>Experience</h2>${expSec.items.map((i) => `<div class="card"><div class="row"><strong>${escapeHtml(i.title)}</strong><span class="meta">${escapeHtml([i.startDate, i.endDate].filter(Boolean).join(' – '))}</span></div><div class="meta">${escapeHtml(i.subtitle || '')}</div><ul>${i.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul></div>`).join('')}</section>` : ''}
    ${config.showSkills && skillsSec?.textContent ? `<section><h2>Skills</h2><div class="card">${escapeHtml(skillsSec.textContent)}</div></section>` : ''}
    ${config.showEducation && eduSec?.items.length ? `<section><h2>Education</h2>${eduSec.items.map((i) => `<div class="card"><strong>${escapeHtml(i.title)}</strong><div class="meta">${escapeHtml([i.subtitle, i.endDate].filter(Boolean).join(' · '))}</div></div>`).join('')}</section>` : ''}
    ${config.showCertifications && certSec?.items.length ? `<section><h2>Certifications</h2>${certSec.items.map((i) => `<div class="card"><strong>${escapeHtml(i.title)}</strong><div class="meta">${escapeHtml(i.subtitle || '')}</div></div>`).join('')}</section>` : ''}
    <footer>© <span id="year"></span> ${escapeHtml(resume.personal.fullName || '')}</footer>
  </div>
  <script src="script.js"></script>
</body>
</html>`;

  const zip = new JSZip();
  zip.file('index.html', html);
  zip.file('styles.css', css);
  zip.file('script.js', js);
  const blob = await zip.generateAsync({ type: 'blob' });
  saveAs(blob, `${sanitizeFileName(resume.personal.fullName || 'portfolio')}-site.zip`);
}

export function exportCoverLetterPDF(letter: CoverLetter) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  let y = 60;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  if (letter.applicantName) {
    doc.text(letter.applicantName, 56, y);
    y += 22;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`${letter.company} · ${letter.role}`, 56, y);
  y += 28;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10.5);
  const lines = doc.splitTextToSize(letter.content || '', w - 112);
  for (const ln of lines) {
    if (y > h - 56) {
      doc.addPage();
      y = 56;
    }
    doc.text(ln, 56, y);
    y += 15.5;
  }
  doc.save(`cover-letter-${sanitizeFileName(`${letter.company}-${letter.role}`)}.pdf`);
}

export async function exportCoverLetterDOCX(letter: CoverLetter) {
  const paras = (letter.content || '').split(/\n\n+/).map(
    (block) =>
      new Paragraph({
        spacing: { after: 180 },
        children: [new TextRun({ text: block.trim(), size: 22 })],
      })
  );
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            spacing: { after: 120 },
            children: [new TextRun({ text: letter.applicantName || letter.title, bold: true, size: 28 })],
          }),
          new Paragraph({
            spacing: { after: 240 },
            children: [new TextRun({ text: `${letter.company} — ${letter.role}`, color: '64748B', size: 20 })],
          }),
          ...paras,
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  saveAs(blob, `cover-letter-${sanitizeFileName(`${letter.company}-${letter.role}`)}.docx`);
}

export function exportApplicationsCSV(apps: JobApplication[]) {
  const headers = ['Company', 'Role', 'Stage', 'Priority', 'Location', 'Arrangement', 'Salary', 'Applied Date', 'Interview Date', 'Follow-Up Date', 'Recruiter', 'Notes'];
  const csvEsc = (v?: string) => `"${String(v || '').replace(/"/g, '""')}"`;
  const rows = apps.map((a) =>
    [
      a.company,
      a.role,
      a.stage,
      a.priority || '',
      a.location,
      a.workArrangement || '',
      a.salary || '',
      a.appliedDate,
      a.interviewDate || '',
      a.followUpDate || '',
      a.recruiterName || '',
      a.notes,
    ]
      .map(csvEsc)
      .join(',')
  );
  const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  saveAs(blob, 'careerpilot-job-applications.csv');
}

export function exportJSONData(payload: unknown, fileName = 'careerpilot-personal-data.json') {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  saveAs(blob, fileName);
}
