import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  GraduationCap,
  Moon,
  Sparkles,
  Sun,
  Trophy,
} from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { Button } from '@/src/components/ui';
import { RESUME_TEMPLATES } from '@/src/data/templates';
import { ResumeDocument } from '@/src/components/ResumeDocument';
import { useAppStore } from '@/src/store/useAppStore';
import { DEMO_MODE_ENABLED } from '@/src/lib/api';
import dreamAchieveMapImg from '@/src/assets/images/dream_achieve_map_1798197533404.jpg';
import type { Resume } from '@/src/types';

const DREAM_STAGES = [
  {
    id: 0,
    num: '01',
    short: 'Past Studies',
    phase: 'Your Foundation',
    title: 'Past Studies & Early Learning',
    summary: 'Subjects, grades, and early strengths',
    detail:
      'Capture what you studied in school, favorite subjects, certifications, and early achievements so nothing you worked hard for gets forgotten.',
    highlights: ['School & core subjects', 'Early certificates', 'Personal interests'],
    pinStyle: { left: '17%', top: '76%' },
    icon: BookOpen,
  },
  {
    id: 1,
    num: '02',
    short: 'College Journey',
    phase: 'Degree & Projects',
    title: 'College Years & Hands-On Work',
    summary: 'Degree, labs, projects, and internships',
    detail:
      'Turn your college degree, final-year project, hackathons, internships, and club roles into clear proof of what you can actually build.',
    highlights: ['Projects & hackathons', 'Internships & workshops', 'Core tech skills'],
    pinStyle: { left: '38%', top: '57%' },
    icon: GraduationCap,
  },
  {
    id: 2,
    num: '03',
    short: 'Career Prep',
    phase: 'With IsmaCareer AI',
    title: 'Resume, Match & Practice',
    summary: 'ATS check, mock interviews, and coding',
    detail:
      'Organize your past and college achievements into 20 clean templates, check job fit, practice English or Tamil interviews, and sharpen coding skills.',
    highlights: ['20 resume templates', 'ATS keyword match', 'Mock interviews & code'],
    pinStyle: { left: '59%', top: '40%' },
    icon: Sparkles,
  },
  {
    id: 3,
    num: '04',
    short: 'Dream Achieved',
    phase: 'Your Goal',
    title: 'Dream Role Achieved',
    summary: 'Track applications and reach your target',
    detail:
      'Track every application from first click to offer, share your portfolio, and keep stepping forward toward the career you dreamed of.',
    highlights: ['Application pipeline', 'Portfolio & roadmap', 'Offer achieved'],
    pinStyle: { left: '80%', top: '22%' },
    icon: Trophy,
  },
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
    accentColor: '#0284c7',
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
    q: 'Does IsmaCareer AI invent skills or metrics on my resume?',
    a: 'No. Every writing action and ATS suggestion strictly restructures and sharpens facts already present in your input. Changes always appear side-by-side and require your explicit approval.',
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
  const [activeStep, setActiveStep] = useState(0);
  const [tplCategory, setTplCategory] = useState<string>('All');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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

  const currentStep = DREAM_STAGES[activeStep] || DREAM_STAGES[0];
  const CurrentIcon = currentStep.icon;

  return (
    <div className="min-h-screen bg-[#EEF3F9] dark:bg-[#050811] text-[#0B1120] dark:text-[#F1F5F9]">
      {/* Sticky 3-Zone Header */}
      <header className="sticky top-0 z-40 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#EEF3F9]/88 dark:bg-[#050811]/88 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
            <BrandMark size={28} />
            <span className="font-display font-bold text-base tracking-tight text-[#0B1120] dark:text-[#F1F5F9]">
              IsmaCareer AI
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#334155] dark:text-[#CBD5E1]">
            <a href="#start" className="hover:text-[#0B1120] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Start
            </a>
            <a href="#templates" className="hover:text-[#0B1120] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Templates
            </a>
            <a href="#interviews" className="hover:text-[#0B1120] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Interviews
            </a>
            <a href="#pricing" className="hover:text-[#0B1120] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#faq" className="hover:text-[#0B1120] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F2] dark:hover:bg-[#0F172A] cursor-pointer"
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

      {/* Opening Interface: Visual Dream Achievement Map */}
      <section id="start" className="relative overflow-hidden border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
        <div className="hero-mesh absolute inset-0 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
          {/* Concise Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#0284C7] dark:text-[#7DD3FC] mb-3">
                IsmaCareer AI · Dream Achievement Map
              </p>
              <h1
                className="font-display font-bold tracking-tight text-[#0B1120] dark:text-[#F1F5F9] leading-[1.08]"
                style={{ fontSize: 'clamp(2.15rem, 3.8vw, 3.35rem)' }}
              >
                Turn your past studies &amp; college journey into your dream career.
              </h1>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#334155] dark:text-[#CBD5E1] max-w-xl">
                See everything in one visual path: what you studied before, what you built in college, how you prepare next, and the dream role you are working to achieve.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link to="/auth?mode=signup">
                <Button size="lg">
                  Start Your Map
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Button variant="outline" size="lg" onClick={handleOpenDemo}>
                Explore IsmaCareer AI
              </Button>
            </div>
          </div>

          {/* Interactive Dream Achievement Map Card */}
          <div className="rounded-2xl border border-[#C8D6E8] dark:border-[#1E2D4A] bg-[#F8FBFF]/92 dark:bg-[#0A1020]/90 shadow-2xl shadow-cyan-500/10 overflow-hidden">
            {/* Map Top Bar */}
            <div className="px-5 py-3 border-b border-[#C8D6E8]/75 dark:border-[#1E2D4A] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1120] dark:text-[#F1F5F9]">
                <span>Visual Career Workflow</span>
                <span className="text-[#52637A] dark:text-[#7DD3FC] font-normal">
                  · Past Studies → College → Career Prep → Dream Achieved
                </span>
              </div>
              <span className="text-[11px] font-mono-code text-[#52637A] dark:text-[#94A3B8]">
                Click any milestone on the map
              </span>
            </div>

            {/* Illustrated 16:9 Map with Interactive Waypoints */}
            <div className="w-full bg-[#050811]">
              <div className="relative aspect-[16/9] max-w-[1040px] mx-auto w-full overflow-hidden">
                <img
                  src={dreamAchieveMapImg}
                  alt="Visual Dream Achievement Map from past studies and college years through career preparation to achieving your dream role"
                  className="w-full h-full object-contain object-center select-none"
                />
                {/* Subtle edge blend into surrounding dark obsidian frame */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/60 via-transparent to-[#050811]/20 pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#050811]/45 via-transparent to-[#050811]/45 pointer-events-none" />

              {/* Interactive Glowing Waypoint Pins */}
              {DREAM_STAGES.map((stage) => {
                const isActive = stage.id === activeStep;
                const Icon = stage.icon;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setActiveStep(stage.id)}
                    style={stage.pinStyle}
                    aria-label={`View step ${stage.num}: ${stage.title}`}
                    aria-pressed={isActive}
                    className="hidden sm:flex absolute -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 group cursor-pointer focus:outline-none z-10"
                  >
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap backdrop-blur-md border transition-all duration-200 ${
                        isActive
                          ? 'bg-[#0284C7]/90 border-[#22D3EE] text-white shadow-lg shadow-cyan-400/30 -translate-y-0.5'
                          : 'bg-[#050811]/80 border-[#1E2D4A] text-[#CBD5E1] group-hover:border-[#22D3EE]/70 group-hover:text-white'
                      }`}
                    >
                      <span className="font-mono-code mr-1.5 opacity-80">{stage.num}</span>
                      {stage.short}
                    </span>
                    <span className="relative flex items-center justify-center">
                      {isActive && (
                        <span className="absolute w-10 h-10 rounded-full bg-[#22D3EE]/35 animate-ping" />
                      )}
                      <span
                        className={`relative w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-200 ${
                          isActive
                            ? 'bg-[#22D3EE] border-white text-[#050811] scale-110 shadow-lg shadow-cyan-400/50'
                            : 'bg-[#0A1020]/90 border-[#38BDF8]/70 text-[#7DD3FC] group-hover:scale-105 group-hover:bg-[#0284C7] group-hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                    </span>
                  </button>
                );
              })}

              {/* Bottom corner quiet goal label */}
              <div className="hidden md:flex absolute bottom-4 left-5 right-5 items-center justify-between pointer-events-none text-[11px] font-mono-code text-[#CBD5E1]/90">
                <span>START · What you have done</span>
                <span className="text-[#7DD3FC]">GOAL · What you will achieve</span>
              </div>
              </div>
            </div>

            {/* 4-Stage Milestone Selector Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-[#C8D6E8]/75 dark:border-[#1E2D4A] divide-x divide-y lg:divide-y-0 divide-[#C8D6E8]/65 dark:divide-[#1E2D4A]">
              {DREAM_STAGES.map((stage) => {
                const isActive = stage.id === activeStep;
                const Icon = stage.icon;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setActiveStep(stage.id)}
                    className={`p-4 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#06B6D4]/12 dark:bg-[#0C2138]/80'
                        : 'hover:bg-[#E2E8F2]/65 dark:hover:bg-[#0F172A]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`font-mono-code text-xs font-semibold ${
                          isActive ? 'text-[#0284C7] dark:text-[#22D3EE]' : 'text-[#52637A] dark:text-[#7DD3FC]'
                        }`}
                      >
                        {stage.num}
                      </span>
                      <Icon
                        className={`w-4 h-4 ${
                          isActive ? 'text-[#0284C7] dark:text-[#22D3EE]' : 'text-[#52637A] dark:text-[#94A3B8]'
                        }`}
                      />
                    </div>
                    <div className="text-sm font-semibold text-[#0B1120] dark:text-[#F1F5F9]">
                      {stage.short}
                    </div>
                    <div className="mt-0.5 text-xs text-[#334155] dark:text-[#CBD5E1] line-clamp-1">
                      {stage.summary}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Milestone Detail Bar */}
            <div className="p-5 sm:p-6 border-t border-[#C8D6E8]/75 dark:border-[#1E2D4A] bg-white/65 dark:bg-[#0F172A]/75">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="max-w-3xl">
                    <div className="flex items-center gap-2 text-xs font-mono-code font-semibold text-[#0284C7] dark:text-[#22D3EE] mb-1">
                      <CurrentIcon className="w-3.5 h-3.5" />
                      <span>
                        Step {currentStep.num} · {currentStep.phase}
                      </span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#0B1120] dark:text-[#F1F5F9]">
                      {currentStep.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                      {currentStep.detail}
                    </p>
                    <p className="mt-2.5 text-xs text-[#52637A] dark:text-[#7DD3FC]">
                      {currentStep.highlights.join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {activeStep < DREAM_STAGES.length - 1 ? (
                      <Button
                        variant="outline"
                        size="md"
                        onClick={() => setActiveStep((prev) => (prev + 1) % DREAM_STAGES.length)}
                      >
                        Next: {DREAM_STAGES[activeStep + 1].short}
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    ) : (
                      <Link to="/auth?mode=signup">
                        <Button size="md">
                          Build Your Dream Map
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      </Link>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Template Gallery Preview */}
      <section id="templates" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-semibold text-[#0284C7] dark:text-[#7DD3FC] mb-2">20 distinct layouts</p>
            <h2 className="font-display text-3xl font-bold tracking-tight">Resume Template Gallery</h2>
          </div>
          <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#E2E8F2]/85 dark:bg-[#0A1020] border border-[#C8D6E8] dark:border-[#1E2D4A]">
            {['All', 'ATS Standard', 'Tech', 'Executive', 'Creative', 'Student'].map((cat) => (
              <button
                key={cat}
                onClick={() => setTplCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  tplCategory === cat
                    ? 'bg-[#0284C7] text-white shadow-sm'
                    : 'text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B1120] dark:hover:text-white'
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
              className="group rounded-xl border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] overflow-hidden flex flex-col"
            >
              <div className="p-4 bg-[#E2E8F2]/65 dark:bg-[#03060E] h-64 overflow-hidden relative">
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
              <div className="p-4 border-t border-[#C8D6E8]/75 dark:border-[#1E2D4A] flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#0B1120] dark:text-[#F1F5F9]">{tpl.name}</div>
                  <div className="text-xs text-[#334155] dark:text-[#CBD5E1]">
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
      <section id="interviews" className="border-y border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#E2E8F2]/60 dark:bg-[#0A1020]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-[#0284C7] dark:text-[#7DD3FC] mb-2">Interview Lab preview</p>
              <h2 className="font-display text-3xl font-bold tracking-tight">
                Focused mock interviews with real follow-up depth.
              </h2>
              <p className="mt-4 text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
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
              <div className="relative rounded-xl overflow-hidden border border-[#C8D6E8] dark:border-[#1E2D4A] aspect-[16/9] bg-[#050811]">
                <img
                  src="/src/assets/images/interview_room_backdrop_1798173819149.jpg"
                  alt="Studio interview room backdrop"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-70"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/95 via-[#0A1020]/45 to-transparent flex flex-col justify-between p-6">
                  <div className="flex items-center justify-between text-xs text-[#F1F5F9]">
                    <span>System Design Round</span>
                    <span className="font-mono-code">04:18 / 20:00</span>
                  </div>
                  <div className="max-w-lg">
                    <p className="text-xs text-[#7DD3FC] mb-1">Question 3 of 5</p>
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

      {/* Pricing */}
      <section id="pricing" className="border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF]/75 dark:bg-[#050811]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-xl mb-12">
            <h2 className="font-display text-3xl font-bold tracking-tight">Simple, transparent plans</h2>
            <p className="mt-2 text-sm text-[#334155] dark:text-[#CBD5E1]">
              Explore core workflows right away in IsmaCareer AI.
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
                features: ['Unlimited resumes & versions', 'Full AI rewriting', 'Adaptive Interview Lab (EN/TA)', 'Cover letter & roadmap builder'],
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
                    ? 'border-[#0284C7] dark:border-[#22D3EE] bg-[#E2E8F2]/65 dark:bg-[#0C2138]/75 shadow-lg'
                    : 'border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A]'
                }`}
              >
                <div className="text-base font-semibold">{tier.name}</div>
                <div className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-1">{tier.audience}</div>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-bold tabular-nums">{tier.price}</span>
                  <span className="text-xs text-[#334155] dark:text-[#CBD5E1]">/ month</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-sm text-[#0B1120] dark:text-[#F1F5F9] flex-1">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#0284C7] dark:text-[#22D3EE] shrink-0 mt-0.5" />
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
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h2 className="font-display text-3xl font-bold tracking-tight mb-8">Frequently asked questions</h2>
        <div className="divide-y divide-[#C8D6E8]/85 dark:divide-[#1E2D4A] border-y border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
          {FAQ_ITEMS.map((item, idx) => (
            <div key={item.q} className="py-4">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left font-medium text-sm sm:text-base cursor-pointer"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#334155] dark:text-[#CBD5E1] shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                />
              </button>
              {openFaq === idx && (
                <p className="mt-3 text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Final CTA & Quiet Footer */}
      <section className="border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#E2E8F2]/55 dark:bg-[#0A1020]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Ready to start with IsmaCareer AI?
          </h2>
          <p className="mt-3 text-sm text-[#334155] dark:text-[#CBD5E1] max-w-md mx-auto">
            Create your first resume or run a practice interview in minutes.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <Link to="/auth?mode=signup">
              <Button size="lg">Start Free</Button>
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

      <footer className="border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#EEF3F9] dark:bg-[#050811]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#334155] dark:text-[#CBD5E1]">
          <div className="flex items-center gap-2">
            <BrandMark size={20} />
            <span className="font-semibold text-[#0B1120] dark:text-[#F1F5F9]">IsmaCareer AI</span>
            <span>·</span>
            <span>© {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#start" className="hover:text-[#0B1120] dark:hover:text-white">Start</a>
            <a href="#templates" className="hover:text-[#0B1120] dark:hover:text-white">Templates</a>
            <a href="#pricing" className="hover:text-[#0B1120] dark:hover:text-white">Pricing</a>
            <Link to="/auth?mode=login" className="hover:text-[#0B1120] dark:hover:text-white">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
