import type { ResumeTemplateId } from '@/src/types';

export interface ResumeTemplateSpec {
  id: ResumeTemplateId;
  name: string;
  category: 'ATS Standard' | 'Tech' | 'Executive' | 'Creative' | 'Student';
  atsOptimized: boolean;
  layout:
    | 'single-clean'
    | 'single-classic'
    | 'single-minimal'
    | 'single-ruled'
    | 'sidebar-left'
    | 'sidebar-left-dark'
    | 'sidebar-right'
    | 'top-banner'
    | 'split-header'
    | 'grid-meta'
    | 'editorial'
    | 'timeline'
    | 'boxed-sections';
  headerAlign: 'left' | 'center';
  headingStyle: 'underline' | 'caps-rule' | 'left-bar' | 'pill-title' | 'plain' | 'filled-strip' | 'dotted';
  defaultAccent: string;
  defaultFont: 'Inter' | 'Plus Jakarta Sans' | 'Georgia' | 'JetBrains Mono';
  description: string;
}

export const RESUME_TEMPLATES: ResumeTemplateSpec[] = [
  {
    id: 'ats-standard',
    name: 'ATS Standard',
    category: 'ATS Standard',
    atsOptimized: true,
    layout: 'single-clean',
    headerAlign: 'left',
    headingStyle: 'underline',
    defaultAccent: '#0f172a',
    defaultFont: 'Inter',
    description: 'Strict single-column machine-readable format optimized for recruitment parsers.',
  },
  {
    id: 'modern-professional',
    name: 'Modern Professional',
    category: 'ATS Standard',
    atsOptimized: true,
    layout: 'split-header',
    headerAlign: 'left',
    headingStyle: 'caps-rule',
    defaultAccent: '#4f46e5',
    defaultFont: 'Plus Jakarta Sans',
    description: 'Balanced contemporary hierarchy with crisp rules and generous breathing room.',
  },
  {
    id: 'classic-corporate',
    name: 'Classic Corporate',
    category: 'Executive',
    atsOptimized: true,
    layout: 'single-classic',
    headerAlign: 'center',
    headingStyle: 'underline',
    defaultAccent: '#1e3a5f',
    defaultFont: 'Georgia',
    description: 'Traditional centered masthead with serif authority for finance, law, and enterprise.',
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    category: 'ATS Standard',
    atsOptimized: true,
    layout: 'single-minimal',
    headerAlign: 'left',
    headingStyle: 'plain',
    defaultAccent: '#334155',
    defaultFont: 'Inter',
    description: 'Pure typographic rhythm with restrained spacing and zero visual noise.',
  },
  {
    id: 'software-engineer',
    name: 'Software Engineer',
    category: 'Tech',
    atsOptimized: true,
    layout: 'single-ruled',
    headerAlign: 'left',
    headingStyle: 'caps-rule',
    defaultAccent: '#2563eb',
    defaultFont: 'JetBrains Mono',
    description: 'Technical single-column layout highlighting systems, repositories, and stack.',
  },
  {
    id: 'full-stack-developer',
    name: 'Full Stack Developer',
    category: 'Tech',
    atsOptimized: true,
    layout: 'grid-meta',
    headerAlign: 'left',
    headingStyle: 'filled-strip',
    defaultAccent: '#6366f1',
    defaultFont: 'Plus Jakarta Sans',
    description: 'Clean header grid with structured engineering sections and project links.',
  },
  {
    id: 'data-scientist',
    name: 'Data Scientist',
    category: 'Tech',
    atsOptimized: false,
    layout: 'sidebar-right',
    headerAlign: 'left',
    headingStyle: 'underline',
    defaultAccent: '#0891b2',
    defaultFont: 'Inter',
    description: 'Main research narrative with a dedicated right rail for tools and publications.',
  },
  {
    id: 'ui-ux-designer',
    name: 'UI/UX Designer',
    category: 'Creative',
    atsOptimized: false,
    layout: 'sidebar-left',
    headerAlign: 'left',
    headingStyle: 'plain',
    defaultAccent: '#7c3aed',
    defaultFont: 'Plus Jakarta Sans',
    description: 'Two-column studio composition showcasing portfolio links, craft, and process.',
  },
  {
    id: 'creative-professional',
    name: 'Creative Professional',
    category: 'Creative',
    atsOptimized: false,
    layout: 'top-banner',
    headerAlign: 'left',
    headingStyle: 'filled-strip',
    defaultAccent: '#0f172a',
    defaultFont: 'Plus Jakarta Sans',
    description: 'Bold dark header canvas contrasting against crisp editorial content blocks.',
  },
  {
    id: 'student',
    name: 'Student',
    category: 'Student',
    atsOptimized: true,
    layout: 'single-clean',
    headerAlign: 'center',
    headingStyle: 'underline',
    defaultAccent: '#3b82f6',
    defaultFont: 'Inter',
    description: 'Single-column format elevating education, coursework, and campus projects.',
  },
  {
    id: 'fresher',
    name: 'Fresher',
    category: 'Student',
    atsOptimized: true,
    layout: 'split-header',
    headerAlign: 'left',
    headingStyle: 'filled-strip',
    defaultAccent: '#0284c7',
    defaultFont: 'Plus Jakarta Sans',
    description: 'Entry-level layout bringing skills, internships, and academic builds forward.',
  },
  {
    id: 'executive',
    name: 'Executive',
    category: 'Executive',
    atsOptimized: true,
    layout: 'single-classic',
    headerAlign: 'center',
    headingStyle: 'caps-rule',
    defaultAccent: '#1e293b',
    defaultFont: 'Georgia',
    description: 'Commanding serif presentation built for VP, Director, and C-suite leadership.',
  },
  {
    id: 'senior-manager',
    name: 'Senior Manager',
    category: 'Executive',
    atsOptimized: false,
    layout: 'sidebar-left-dark',
    headerAlign: 'left',
    headingStyle: 'underline',
    defaultAccent: '#1e293b',
    defaultFont: 'Plus Jakarta Sans',
    description: 'Authoritative dark left sidebar pairing core leadership profile with track record.',
  },
  {
    id: 'academic',
    name: 'Academic',
    category: 'Executive',
    atsOptimized: true,
    layout: 'editorial',
    headerAlign: 'center',
    headingStyle: 'underline',
    defaultAccent: '#334155',
    defaultFont: 'Georgia',
    description: 'Structured CV layout suited for publications, teaching, grants, and research.',
  },
  {
    id: 'elegant',
    name: 'Elegant',
    category: 'Creative',
    atsOptimized: false,
    layout: 'editorial',
    headerAlign: 'center',
    headingStyle: 'dotted',
    defaultAccent: '#4338ca',
    defaultFont: 'Georgia',
    description: 'Poised serif styling with delicate horizontal rules and balanced whitespace.',
  },
  {
    id: 'startup-professional',
    name: 'Startup Professional',
    category: 'Tech',
    atsOptimized: false,
    layout: 'boxed-sections',
    headerAlign: 'left',
    headingStyle: 'caps-rule',
    defaultAccent: '#6366f1',
    defaultFont: 'Plus Jakarta Sans',
    description: 'Crisp modular layout built for high-ownership builders and product operators.',
  },
  {
    id: 'technical-specialist',
    name: 'Technical Specialist',
    category: 'Tech',
    atsOptimized: false,
    layout: 'timeline',
    headerAlign: 'left',
    headingStyle: 'left-bar',
    defaultAccent: '#0e7490',
    defaultFont: 'JetBrains Mono',
    description: 'Chronological timeline axis suited for cloud, DevOps, and security specialists.',
  },
  {
    id: 'business-analyst',
    name: 'Business Analyst',
    category: 'ATS Standard',
    atsOptimized: true,
    layout: 'single-ruled',
    headerAlign: 'left',
    headingStyle: 'underline',
    defaultAccent: '#1d4ed8',
    defaultFont: 'Inter',
    description: 'Structured single-column layout emphasizing analytical deliverables and clarity.',
  },
  {
    id: 'career-switcher',
    name: 'Career Switcher',
    category: 'Creative',
    atsOptimized: false,
    layout: 'sidebar-left',
    headerAlign: 'left',
    headingStyle: 'filled-strip',
    defaultAccent: '#4f46e5',
    defaultFont: 'Plus Jakarta Sans',
    description: 'Functional sidebar highlighting transferable skills alongside recent projects.',
  },
  {
    id: 'international-professional',
    name: 'International Professional',
    category: 'Executive',
    atsOptimized: true,
    layout: 'grid-meta',
    headerAlign: 'left',
    headingStyle: 'caps-rule',
    defaultAccent: '#0f172a',
    defaultFont: 'Inter',
    description: 'Clean EU/global-ready resume format highlighting languages and mobility.',
  },
];

export function getTemplateSpec(id: ResumeTemplateId): ResumeTemplateSpec {
  return RESUME_TEMPLATES.find((t) => t.id === id) || RESUME_TEMPLATES[0];
}
