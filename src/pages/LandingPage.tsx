import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileSearch,
  FileText,
  Layers,
  Map,
  Mic,
  Moon,
  Sun,
  Briefcase,
  Code2,
} from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { Button, ScoreRing } from '@/src/components/ui';
import { RESUME_TEMPLATES } from '@/src/data/templates';
import { ResumeDocument } from '@/src/components/ResumeDocument';
import { useAppStore } from '@/src/store/useAppStore';
import { DEMO_MODE_ENABLED } from '@/src/lib/api';
import type { Resume } from '@/src/types';

const DEMO_STAGES = [
  { id: 0, label: 'Resume Draft', short: 'Draft' },
  { id: 1, label: 'AI Refinement', short: 'Refine' },
  { id: 2, label: 'ATS Analysis', short: 'ATS' },
  { id: 3, label: 'Interview Practice', short: 'Interview' },
  { id: 4, label: 'Career Roadmap', short: 'Roadmap' },
];

const SAMPLE_PREVIEW_RESUME: Resume = {
  id: 'landing_preview',
  title: 'Software Engineer Preview',
  createdAt: '',
  updatedAt: '',
  personal: {
    fullName: 'Meera Nair',
    headline: 'Product Software Engineer',
    email: 'meera@example.com',
    phone: '+91 90000 00000',
    location: 'Chennai, India',
    github: 'github.com/meera',
  },
  style: {
    templateId: 'modern-professional',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 'sm',
    lineSpacing: 'compact',
    margins: 'narrow',
    accentColor: '#4f46e5',
    pageSize: 'A4',
  },
  versions: [],
  sections: [
    {
      id: 'lp_s1',
      type: 'summary',
      label: 'Summary',
      visible: true,
      textContent: 'Software engineer building accessible web applications and clean REST APIs.',
      items: [],
    },
    {
      id: 'lp_s2',
      type: 'experience',
      label: 'Experience',
      visible: true,
      items: [
        {
          id: 'lp_e1',
          title: 'Frontend Engineer',
          subtitle: 'Sample Product Studio',
          startDate: '2023',
          endDate: 'Present',
          bullets: ['Built modular React & TypeScript interfaces for customer workflows.'],
        },
      ],
    },
    {
      id: 'lp_s3',
      type: 'skills',
      label: 'Skills',
      visible: true,
      textContent: 'React · TypeScript · Python · PostgreSQL · Docker',
      items: [],
    },
  ],
};

const FAQ_ITEMS = [
  {
    q: 'Does CareerPilot AI invent skills or metrics on my resume?',
    a: 'No. Every AI writing action and ATS suggestion strictly restructures and sharpens facts already present in your input. Changes always appear side-by-side and require your explicit approval.',
  },
  {
    q: 'Are ATS compatibility scores a guarantee of passing screening?',
    a: 'No. Scores are transparent weighted estimates based on keyword coverage, skills alignment, structure, readability, experience clarity, and education. Different employers use different recruitment systems.',
  },
  {
    q: 'How does the Interview Lab voice mode work?',
    a: 'It uses your browser’s built-in Speech Recognition and Speech Synthesis APIs with explicit microphone permission and automatic text fallback. Raw audio is not stored by default.',
  },
  {
    q: 'Which languages are supported in Interview Lab?',
    a: 'English and Tamil are supported out of the box, with voice support depending on your browser’s speech engine capabilities.',
  },
  {
    q: 'Can I export selectable-text PDF and Word files?',
    a: 'Yes. Resume Studio exports text-selectable PDF files, editable DOCX Word documents, and plain text files that match your selected structure and styling.',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { theme, toggleTheme, loginDemo, currentUserId } = useAppStore();
  const [stage, setStage] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [tplCategory, setTplCategory] = useState<string>('All');
  const [showAfter, setShowAfter] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setInterval(() => {
      setStage((s) => (s + 1) % DEMO_STAGES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [autoPlay]);

  const galleryTemplates = useMemo(() => {
    const filtered =
      tplCategory === 'All'
        ? RESUME_TEMPLATES
        : RESUME_TEMPLATES.filter((t) => t.category === tplCategory);
    return filtered.slice(0, 6);
  }, [tplCategory]);

  const handleOpenDemo = async () => {
    if (!DEMO_MODE_ENABLED) {
      navigate('/auth?mode=signup');
      return;
    }
    await loginDemo();
    navigate('/app');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#08090D] text-[#0F172A] dark:text-[#F8FAFC]">
      {/* Sticky 3-Zone Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-[#252936]/80 bg-[#F8FAFC]/80 dark:bg-[#08090D]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
            <BrandMark size={28} />
            <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              CareerPilot AI
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-[#94A3B8]">
            <a href="#product" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Product
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#templates" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Templates
            </a>
            <a href="#interviews" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Interviews
            </a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-[#151821] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {currentUserId ? (
              <Link to="/app">
                <Button size="sm">Open Workspace</Button>
              </Link>
            ) : (
              <>
                <Link to="/auth?mode=login" className="hidden sm:inline-flex">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/auth?mode=signup">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="product" className="relative overflow-hidden border-b border-slate-200 dark:border-[#252936]">
        <div className="hero-mesh absolute inset-0 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium tracking-wide text-[#4F46E5] dark:text-[#22D3EE] mb-4">
                Your Career. Your Future. Powered by AI.
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] leading-[1.08]"
                style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.65rem)' }}
              >
                Your Next Career Move Starts Here.
              </h1>
              <p className="mt-5 text-base leading-relaxed text-slate-600 dark:text-[#94A3B8] max-w-xl">
                Build a resume that represents your potential, master interviews and navigate your career with an intelligent AI copilot.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to="/auth?mode=signup">
                  <Button size="lg">
                    Start Building Free
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Button variant="outline" size="lg" onClick={handleOpenDemo}>
                  Explore CareerPilot
                </Button>
              </div>
              <p className="mt-5 text-xs text-slate-500 dark:text-[#94A3B8]">
                20 resume templates · Transparent ATS weights · English &amp; Tamil mock interviews
              </p>
            </div>

            {/* Interactive Hero Product Demonstration */}
            <div className="lg:col-span-7">
              <div className="rounded-xl border border-slate-200 dark:border-[#252936] bg-white/95 dark:bg-[#101218]/95 shadow-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-[#252936] flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                    Product demonstration · Interactive walkthrough
                  </span>
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {DEMO_STAGES.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          setAutoPlay(false);
                          setStage(item.id);
                        }}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                          stage === item.id
                            ? 'bg-[#6366F1] text-white'
                            : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {item.short}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-6 min-h-[340px] flex flex-col justify-center">
                  <AnimatePresence mode="wait">
                    {stage === 0 && (
                      <motion.div
                        key="s0"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.25 }}
                        className="rounded-lg border border-slate-200 dark:border-[#252936] bg-slate-50 dark:bg-[#151821] p-5"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#252936] pb-3 mb-4">
                          <div>
                            <div className="font-display font-bold text-slate-900 dark:text-white">Arjun Subramanian</div>
                            <div className="text-xs text-slate-500">Full Stack Engineer · Bengaluru</div>
                          </div>
                          <span className="text-xs font-mono-code text-slate-400">A4 · ATS Standard</span>
                        </div>
                        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white mb-1">Summary</div>
                            <p>Developer working on web apps using React and Python APIs.</p>
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white mb-1">Experience</div>
                            <p>• Helped build dashboards and worked on database queries.</p>
                            <p>• Fixed bugs reported by QA team every sprint.</p>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {stage === 1 && (
                      <motion.div
                        key="s1"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.25 }}
                        className="grid sm:grid-cols-2 gap-4"
                      >
                        <div className="p-4 rounded-lg border border-slate-200 dark:border-[#252936] bg-slate-50 dark:bg-[#151821]">
                          <div className="text-[11px] font-medium text-slate-500 mb-2">Original wording</div>
                          <p className="text-sm text-slate-600 dark:text-slate-300">
                            “Helped build dashboards and worked on database queries.”
                          </p>
                        </div>
                        <div className="p-4 rounded-lg border border-[#6366F1]/50 bg-[#6366F1]/5">
                          <div className="text-[11px] font-medium text-[#6366F1] dark:text-[#22D3EE] mb-2">
                            Suggested edit · Requires approval
                          </div>
                          <p className="text-sm text-slate-900 dark:text-white">
                            “Implemented dashboard views and optimized database queries using structured indexing.”
                          </p>
                          <p className="mt-3 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                            No invented metrics added. Only clarifies facts provided.
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {stage === 2 && (
                      <motion.div
                        key="s2"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.25 }}
                        className="flex flex-col sm:flex-row items-center gap-8"
                      >
                        <ScoreRing score={84} size={132} strokeWidth={10} label="Estimated" />
                        <div className="flex-1 w-full space-y-3 text-xs">
                          {[
                            { name: 'Keyword Coverage (30%)', val: 82 },
                            { name: 'Skills Alignment (20%)', val: 90 },
                            { name: 'Experience Relevance (20%)', val: 78 },
                            { name: 'Structure & Readability (25%)', val: 92 },
                          ].map((row) => (
                            <div key={row.name}>
                              <div className="flex justify-between mb-1">
                                <span className="text-slate-600 dark:text-slate-300">{row.name}</span>
                                <span className="font-mono-code text-slate-900 dark:text-white">{row.val}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#252936] overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${row.val}%` }}
                                  transition={{ duration: 0.6 }}
                                  className="h-full bg-gradient-to-r from-[#6366F1] to-[#22D3EE]"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}

                    {stage === 3 && (
                      <motion.div
                        key="s3"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.25 }}
                        className="space-y-4"
                      >
                        <div className="p-4 rounded-lg border border-slate-200 dark:border-[#252936] bg-slate-50 dark:bg-[#151821]">
                          <div className="text-[11px] text-[#6366F1] dark:text-[#22D3EE] mb-1">
                            Adaptive Technical Interviewer · Question 2 of 6
                          </div>
                          <p className="text-sm font-medium text-slate-900 dark:text-white">
                            “You mentioned optimizing database queries. How did you verify the bottleneck before adding an index, and what write-overhead trade-offs did you consider?”
                          </p>
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#94A3B8]">
                          <span>Supports English &amp; Tamil · Text or browser speech</span>
                          <span>No raw audio stored</span>
                        </div>
                      </motion.div>
                    )}

                    {stage === 4 && (
                      <motion.div
                        key="s4"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.25 }}
                        className="space-y-3"
                      >
                        {[
                          { phase: 'Foundation', title: 'Audit Resume & Core ATS Structure', done: true },
                          { phase: 'Core Mastery', title: 'SQL Indexing & Query Plan Practice', done: true },
                          { phase: 'Portfolio', title: 'Document Flagship Architecture Case Study', done: false },
                          { phase: 'Interview Readiness', title: 'Complete 3 Scored Mock Sessions', done: false },
                        ].map((m) => (
                          <div
                            key={m.title}
                            className="flex items-center justify-between gap-4 p-3 rounded-lg border border-slate-200 dark:border-[#252936] bg-slate-50 dark:bg-[#151821]"
                          >
                            <div>
                              <div className="text-[11px] text-slate-500">{m.phase}</div>
                              <div className="text-sm font-medium text-slate-900 dark:text-white">{m.title}</div>
                            </div>
                            <span className="text-xs font-medium text-slate-500 dark:text-[#22D3EE]">
                              {m.done ? 'Completed' : 'Planned'}
                            </span>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Bento Grid */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-[#6366F1] dark:text-[#22D3EE] mb-2">Core capabilities</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            One calm operating system for your entire job search.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
          <div className="md:col-span-4 p-7 rounded-xl border border-slate-200 dark:border-[#252936] bg-white dark:bg-[#151821] flex flex-col justify-between">
            <div>
              <FileText className="w-5 h-5 text-[#6366F1] mb-4" />
              <h3 className="text-xl font-semibold">Resume Studio with 20 real templates</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8] max-w-xl leading-relaxed">
                Three-panel editing workspace with drag-and-drop section ordering, live A4 and US Letter preview, undo/redo, version snapshots, contextual AI rewriting with explicit approval, and selectable-text PDF and DOCX exports.
              </p>
            </div>
            <div className="mt-6 text-xs text-slate-500 dark:text-[#94A3B8]">
              ATS-standard single column · Creative two-column · Academic · Executive
            </div>
          </div>

          <div className="md:col-span-2 p-7 rounded-xl border border-slate-200 dark:border-[#252936] bg-white dark:bg-[#151821]">
            <FileSearch className="w-5 h-5 text-[#22D3EE] mb-4" />
            <h3 className="text-lg font-semibold">Transparent ATS Engine</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
              Upload PDF or DOCX files, adjust scoring weights, inspect matched and missing keywords, and export full PDF audit reports.
            </p>
          </div>

          <div className="md:col-span-3 p-7 rounded-xl border border-slate-200 dark:border-[#252936] bg-white dark:bg-[#151821]">
            <Mic className="w-5 h-5 text-[#8B5CF6] mb-4" />
            <h3 className="text-lg font-semibold">Adaptive Interview Lab</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
              Ten interview modes in English and Tamil with optional browser voice controls, follow-up probing, STAR analysis, and transcript-only evaluation reports.
            </p>
          </div>

          <div className="md:col-span-3 p-7 rounded-xl border border-slate-200 dark:border-[#252936] bg-white dark:bg-[#151821]">
            <Code2 className="w-5 h-5 text-[#6366F1] mb-4" />
            <h3 className="text-lg font-semibold">Coding Arena &amp; Assessments</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
              Practice algorithmic and SQL problems with instant JavaScript test execution and structured AI code complexity reviews.
            </p>
          </div>

          <div className="md:col-span-2 p-6 rounded-xl border border-slate-200 dark:border-[#252936] bg-white dark:bg-[#151821]">
            <Briefcase className="w-5 h-5 text-slate-500 mb-3" />
            <h3 className="text-base font-semibold">Job Pipeline Kanban</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8]">
              Drag applications across stages, record interview dates, and link tailored resumes.
            </p>
          </div>
          <div className="md:col-span-2 p-6 rounded-xl border border-slate-200 dark:border-[#252936] bg-white dark:bg-[#151821]">
            <Map className="w-5 h-5 text-slate-500 mb-3" />
            <h3 className="text-base font-semibold">Career Roadmap</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8]">
              Turn weekly study availability into structured phases and concrete deliverables.
            </p>
          </div>
          <div className="md:col-span-2 p-6 rounded-xl border border-slate-200 dark:border-[#252936] bg-white dark:bg-[#151821]">
            <Layers className="w-5 h-5 text-slate-500 mb-3" />
            <h3 className="text-base font-semibold">Portfolio &amp; Cover Letters</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8]">
              Export clean HTML portfolios and tailored cover letters directly from your real profile.
            </p>
          </div>
        </div>
      </section>

      {/* Before & After Comparison */}
      <section className="border-y border-slate-200 dark:border-[#252936] bg-white dark:bg-[#101218]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-medium text-[#6366F1] dark:text-[#22D3EE] mb-2">Product demonstration</p>
              <h2 className="font-display text-3xl font-bold tracking-tight">
                Sharper phrasing without inventing facts.
              </h2>
            </div>
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-[#151821] border border-slate-200 dark:border-[#252936]">
              <button
                onClick={() => setShowAfter(false)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  !showAfter ? 'bg-white dark:bg-[#252936] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Before
              </button>
              <button
                onClick={() => setShowAfter(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  showAfter ? 'bg-white dark:bg-[#252936] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                After AI Edit
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className={`p-6 rounded-xl border transition-opacity ${!showAfter ? 'border-[#6366F1] opacity-100' : 'border-slate-200 dark:border-[#252936] opacity-75'} bg-[#F8FAFC] dark:bg-[#151821]`}>
              <div className="text-xs font-medium text-slate-500 mb-3">Original draft</div>
              <ul className="space-y-2.5 text-sm text-slate-600 dark:text-[#94A3B8]">
                <li>• Responsible for backend APIs and helping frontend devs connect forms.</li>
                <li>• Worked on database stuff when pages got slow for users.</li>
                <li>• Good at communication and learning new frameworks quickly.</li>
              </ul>
            </div>
            <div className={`p-6 rounded-xl border transition-opacity ${showAfter ? 'border-[#6366F1] opacity-100' : 'border-slate-200 dark:border-[#252936] opacity-75'} bg-[#F8FAFC] dark:bg-[#151821]`}>
              <div className="text-xs font-medium text-[#6366F1] dark:text-[#22D3EE] mb-3">
                Suggested edit · User approved
              </div>
              <ul className="space-y-2.5 text-sm text-slate-900 dark:text-[#F8FAFC]">
                <li>• Maintained REST API contracts and partnered with frontend engineers on form integration.</li>
                <li>• Diagnosed slow page queries and restructured database lookups to resolve bottlenecks.</li>
                <li>• Documented API changes clearly across engineering teams to speed up onboarding.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Template Gallery Preview */}
      <section id="templates" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium text-[#6366F1] dark:text-[#22D3EE] mb-2">20 distinct layouts</p>
            <h2 className="font-display text-3xl font-bold tracking-tight">Resume Template Gallery</h2>
          </div>
          <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#151821] border border-slate-200 dark:border-[#252936]">
            {['All', 'ATS Standard', 'Tech', 'Executive', 'Creative', 'Student'].map((cat) => (
              <button
                key={cat}
                onClick={() => setTplCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  tplCategory === cat
                    ? 'bg-white dark:bg-[#252936] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {galleryTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="group rounded-xl border border-slate-200 dark:border-[#252936] bg-white dark:bg-[#151821] overflow-hidden flex flex-col"
            >
              <div className="p-4 bg-slate-100 dark:bg-[#0C0E14] h-64 overflow-hidden relative">
                <div className="origin-top-left scale-[0.46] w-[217%] pointer-events-none select-none">
                  <ResumeDocument
                    resume={{
                      ...SAMPLE_PREVIEW_RESUME,
                      style: { ...SAMPLE_PREVIEW_RESUME.style, templateId: tpl.id, accentColor: tpl.defaultAccent },
                    }}
                    compact
                  />
                </div>
              </div>
              <div className="p-4 border-t border-slate-200 dark:border-[#252936] flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{tpl.name}</div>
                  <div className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    {tpl.category} · {tpl.atsOptimized ? 'ATS-friendly' : 'Creative layout'}
                  </div>
                </div>
                <Link to="/auth?mode=signup">
                  <Button variant="outline" size="sm">
                    Use
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interview Room Preview */}
      <section id="interviews" className="border-y border-slate-200 dark:border-[#252936] bg-white dark:bg-[#101218]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#6366F1] dark:text-[#22D3EE] mb-2">Interview Lab preview</p>
              <h2 className="font-display text-3xl font-bold tracking-tight">
                Focused mock interviews with real follow-up depth.
              </h2>
              <p className="mt-4 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                Configure role, experience level, difficulty, question count, and language (English or Tamil). Switch seamlessly between text and browser speech synthesis/recognition. Evaluation covers transcript clarity, relevance, structure, and problem-solving—never facial or biometric guesswork.
              </p>
              <div className="mt-6">
                <Button onClick={handleOpenDemo}>
                  Try Interview Lab
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <div className="lg:col-span-7">
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-[#252936] aspect-[16/9] bg-[#08090D]">
                <img
                  src="/src/assets/images/interview_room_backdrop_1798173819149.jpg"
                  alt="Minimalist studio interview room backdrop"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#08090D]/90 via-[#08090D]/35 to-transparent flex flex-col justify-between p-6">
                  <div className="flex items-center justify-between text-xs text-slate-200">
                    <span>Product demonstration · System Design Round</span>
                    <span className="font-mono-code">04:18 / 20:00</span>
                  </div>
                  <div className="max-w-lg">
                    <p className="text-xs text-[#22D3EE] mb-1">Question 3 of 5</p>
                    <p className="text-sm sm:text-base font-medium text-white leading-snug">
                      “How would you design a rate-limited resume export queue that handles PDF bursts without blocking API reads?”
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h2 className="font-display text-3xl font-bold tracking-tight mb-10">How it works</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            { num: '01', title: 'Build your baseline', desc: 'Complete onboarding and assemble structured resumes with 20 templates.' },
            { num: '02', title: 'Analyze alignment', desc: 'Compare your resume against target roles with transparent ATS weighting.' },
            { num: '03', title: 'Practice deliberately', desc: 'Run English or Tamil mock interviews and solve coding challenges.' },
            { num: '04', title: 'Track progress', desc: 'Manage applications across a Kanban board and follow weekly roadmap steps.' },
          ].map((step) => (
            <div key={step.num} className="border-t border-slate-300 dark:border-[#252936] pt-5">
              <div className="text-xs font-mono-code text-[#6366F1] mb-2">{step.num}</div>
              <h3 className="font-semibold text-base mb-1.5">{step.title}</h3>
              <p className="text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-slate-200 dark:border-[#252936] bg-white dark:bg-[#101218]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-xl mb-12">
            <h2 className="font-display text-3xl font-bold tracking-tight">Simple, transparent plans</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8]">
              Explore core workflows right away in this preview workspace.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                name: 'Starter',
                audience: 'For students and first resumes',
                price: '$0',
                features: ['Up to 3 resumes', 'All 20 templates', 'PDF, DOCX & TXT export', 'Basic ATS checklist'],
              },
              {
                name: 'Pro',
                audience: 'For active job seekers',
                price: '$14',
                highlight: true,
                features: ['Unlimited resumes & versions', 'Full Gemini AI rewriting', 'Adaptive Interview Lab (EN/TA)', 'Cover letter & roadmap builder'],
              },
              {
                name: 'Career Plus',
                audience: 'For intensive role transitions',
                price: '$29',
                features: ['Everything in Pro', 'Priority AI coding reviews', 'Portfolio HTML exports', 'Extended analytics & history'],
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={`p-7 rounded-xl border flex flex-col ${
                  tier.highlight
                    ? 'border-[#6366F1] bg-[#6366F1]/[0.04]'
                    : 'border-slate-200 dark:border-[#252936] bg-[#F8FAFC] dark:bg-[#151821]'
                }`}
              >
                <div className="text-base font-semibold">{tier.name}</div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1">{tier.audience}</div>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-bold tabular-nums">{tier.price}</span>
                  <span className="text-xs text-slate-500">/ month</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 flex-1">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#6366F1] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/auth?mode=signup" className="mt-8 block">
                  <Button variant={tier.highlight ? 'primary' : 'outline'} className="w-full justify-center">
                    Start with {tier.name}
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h2 className="font-display text-3xl font-bold tracking-tight mb-8">Frequently asked questions</h2>
        <div className="divide-y divide-slate-200 dark:divide-[#252936] border-y border-slate-200 dark:border-[#252936]">
          {FAQ_ITEMS.map((item, idx) => (
            <div key={item.q} className="py-4">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left font-medium text-sm sm:text-base cursor-pointer"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                />
              </button>
              {openFaq === idx && (
                <p className="mt-3 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Final CTA & Quiet Footer */}
      <section className="border-t border-slate-200 dark:border-[#252936]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Turn Your Potential Into Opportunity.
          </h2>
          <p className="mt-3 text-sm text-slate-600 dark:text-[#94A3B8] max-w-md mx-auto">
            Start building your first ATS-ready resume or run a live practice interview in minutes.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <Link to="/auth?mode=signup">
              <Button size="lg">Start Building Free</Button>
            </Link>
            {DEMO_MODE_ENABLED ? (
              <Button variant="outline" size="lg" onClick={handleOpenDemo}>
                Open Demo Workspace
              </Button>
            ) : (
              <Link to="/auth?mode=login">
                <Button variant="outline" size="lg">Sign In</Button>
              </Link>
            )}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-[#252936] bg-white dark:bg-[#08090D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-[#94A3B8]">
          <div className="flex items-center gap-2">
            <BrandMark size={20} />
            <span className="font-medium text-slate-700 dark:text-slate-300">CareerPilot AI</span>
            <span>·</span>
            <span>© {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white">Features</a>
            <a href="#templates" className="hover:text-slate-900 dark:hover:text-white">Templates</a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white">Pricing</a>
            <Link to="/auth?mode=login" className="hover:text-slate-900 dark:hover:text-white">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
