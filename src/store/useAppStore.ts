import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActivityEntry,
  ATSAnalysisRecord,
  CopilotConversation,
  CopilotMessage,
  CopilotMode,
  CoverLetter,
  InterviewSessionRecord,
  JobApplication,
  NotificationItem,
  OnboardingData,
  PipelineStage,
  PortfolioConfig,
  Resume,
  ResumeStyleSettings,
  RoadmapMilestone,
  SkillAssessmentAttempt,
  ThemeMode,
  UserAccount,
} from '@/src/types';
import { sha256Hex, uid } from '@/src/lib/utils';
import {
  api,
  clearAuthTokens,
  DEMO_MODE_ENABLED,
  getAccessToken,
  getApiErrorMessage,
  IS_REMOTE_BACKEND,
  setAuthTokens,
} from '@/src/lib/api';
import { backendSync, dismissSyncError, hydrateWorkspaceFromBackend } from '@/src/lib/backendSync';

export function createStarterResume(profile: OnboardingData, title = 'Primary Resume'): Resume {
  const now = new Date().toISOString();
  return {
    id: uid('res'),
    title,
    createdAt: now,
    updatedAt: now,
    personal: {
      fullName: profile.fullName || 'Your Name',
      headline: profile.headline || profile.desiredRole || 'Software Engineer',
      email: '',
      phone: '',
      location: profile.preferredLocation || '',
      linkedin: '',
      github: '',
      website: '',
    },
    style: {
      templateId: 'modern-professional',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 'md',
      lineSpacing: 'normal',
      margins: 'normal',
      accentColor: '#4f46e5',
      pageSize: 'A4',
    },
    versions: [],
    sections: [
      {
        id: uid('sec'),
        type: 'summary',
        label: 'Professional Summary',
        visible: true,
        textContent: profile.careerGoals
          ? `${profile.headline || profile.desiredRole || 'Professional'} focused on ${profile.careerGoals}.`
          : 'Focused professional building reliable products and growing technical depth.',
        items: [],
      },
      {
        id: uid('sec'),
        type: 'experience',
        label: 'Work Experience',
        visible: true,
        items: [
          {
            id: uid('it'),
            title: profile.currentRole || 'Role Title',
            subtitle: 'Organization Name',
            location: profile.preferredLocation || 'City / Remote',
            startDate: 'Jan 2024',
            endDate: 'Present',
            bullets: [
              'Describe a key system, feature, or workflow you owned and how you approached it.',
              'Summarize collaboration with teammates or stakeholders on a specific deliverable.',
            ],
          },
        ],
      },
      {
        id: uid('sec'),
        type: 'projects',
        label: 'Projects',
        visible: true,
        items: [
          {
            id: uid('it'),
            title: 'Featured Project',
            subtitle: profile.technicalSkills.slice(0, 3).join(', ') || 'Core Technologies',
            startDate: '2025',
            endDate: '2025',
            bullets: [
              'Outline the problem solved, architecture decisions, and key outcomes.',
            ],
          },
        ],
      },
      {
        id: uid('sec'),
        type: 'skills',
        label: 'Skills',
        visible: true,
        textContent: [...profile.technicalSkills, ...profile.softSkills].join(', ') || 'TypeScript, React, SQL, Problem Solving',
        items: [],
      },
      {
        id: uid('sec'),
        type: 'education',
        label: 'Education',
        visible: true,
        items: [
          {
            id: uid('it'),
            title: profile.education || 'Bachelor of Technology in Computer Science',
            subtitle: 'University / Institution',
            startDate: '2020',
            endDate: '2024',
            bullets: [],
          },
        ],
      },
      {
        id: uid('sec'),
        type: 'certifications',
        label: 'Certifications',
        visible: false,
        items: [],
      },
      {
        id: uid('sec'),
        type: 'achievements',
        label: 'Achievements',
        visible: false,
        items: [],
      },
      {
        id: uid('sec'),
        type: 'publications',
        label: 'Publications',
        visible: false,
        items: [],
      },
      {
        id: uid('sec'),
        type: 'languages',
        label: 'Languages',
        visible: true,
        textContent: 'English (Fluent)',
        items: [],
      },
      {
        id: uid('sec'),
        type: 'volunteer',
        label: 'Volunteer Experience',
        visible: false,
        items: [],
      },
      {
        id: uid('sec'),
        type: 'links',
        label: 'Professional Links',
        visible: false,
        items: [],
      },
    ],
  };
}

function createDemoWorkspaceData() {
  const now = new Date();
  const isoAgo = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();

  const demoProfile: OnboardingData = {
    fullName: 'Ananya Krishnan',
    headline: 'Full Stack Software Engineer · React, TypeScript & Python',
    education: 'B.E. Computer Science, Anna University',
    experienceLevel: 'Mid-Level (2-5 yrs)',
    currentRole: 'Software Engineer',
    desiredRole: 'Senior Full Stack Engineer',
    technicalSkills: ['React', 'TypeScript', 'Python', 'Django', 'PostgreSQL', 'Docker', 'REST APIs', 'Tailwind CSS'],
    softSkills: ['System thinking', 'Technical writing', 'Cross-functional collaboration', 'Mentoring'],
    preferredIndustry: 'Developer Tools & SaaS',
    careerGoals: 'Lead full-stack product initiatives and strengthen distributed systems architecture.',
    preferredLocation: 'Bengaluru / Remote',
    learningAvailability: '6-8 hours / week',
    interviewConfidence: 3,
  };

  const demoResume: Resume = {
    id: 'demo_res_1',
    title: 'Senior Full Stack Engineer — SaaS',
    createdAt: isoAgo(18),
    updatedAt: isoAgo(1),
    personal: {
      fullName: 'Ananya Krishnan',
      headline: 'Full Stack Software Engineer',
      email: 'ananya.krishnan@example.com',
      phone: '+91 98765 43210',
      location: 'Bengaluru, India',
      linkedin: 'linkedin.com/in/ananya-krishnan',
      github: 'github.com/ananya-dev',
      website: 'ananyakrishnan.dev',
    },
    style: {
      templateId: 'modern-professional',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 'md',
      lineSpacing: 'normal',
      margins: 'normal',
      accentColor: '#4f46e5',
      pageSize: 'A4',
    },
    versions: [
      {
        id: 'demo_ver_1',
        label: 'Initial draft before ATS polish',
        createdAt: isoAgo(9),
        personal: {
          fullName: 'Ananya Krishnan',
          headline: 'Software Engineer',
          email: 'ananya.krishnan@example.com',
          phone: '+91 98765 43210',
          location: 'Bengaluru, India',
        },
        style: {
          templateId: 'ats-standard',
          fontFamily: 'Inter',
          fontSize: 'md',
          lineSpacing: 'normal',
          margins: 'normal',
          accentColor: '#0f172a',
          pageSize: 'A4',
        },
        sections: [],
      },
    ],
    sections: [
      {
        id: 'sec_sum',
        type: 'summary',
        label: 'Professional Summary',
        visible: true,
        textContent:
          'Full stack engineer with experience building accessible React and TypeScript web applications backed by Python/Django REST APIs and PostgreSQL. Focused on maintainable architecture, query performance, and collaborative product delivery.',
        items: [],
      },
      {
        id: 'sec_exp',
        type: 'experience',
        label: 'Work Experience',
        visible: true,
        items: [
          {
            id: 'exp_1',
            title: 'Software Engineer',
            subtitle: 'Kestrel Cloud Systems',
            location: 'Bengaluru, India',
            startDate: 'Jul 2023',
            endDate: 'Present',
            bullets: [
              'Designed and implemented modular React and TypeScript workflow screens serving internal operations teams.',
              'Refactored Django REST endpoints and added composite PostgreSQL indexes, reducing average API response time by 42%.',
              'Built automated CI test checks with pytest and Playwright to catch regression defects before release.',
            ],
          },
          {
            id: 'exp_2',
            title: 'Junior Software Developer',
            subtitle: 'MetricFlow Analytics',
            location: 'Chennai, India',
            startDate: 'Jun 2021',
            endDate: 'Jun 2023',
            bullets: [
              'Developed reusable dashboard chart components and keyboard-accessible filter controls with Tailwind CSS.',
              'Integrated scheduled CSV reporting pipelines and structured validation schemas for incoming payloads.',
            ],
          },
        ],
      },
      {
        id: 'sec_proj',
        type: 'projects',
        label: 'Projects',
        visible: true,
        items: [
          {
            id: 'proj_1',
            title: 'QueryLens — SQL Plan Visualizer',
            subtitle: 'React, TypeScript, PostgreSQL, Docker',
            startDate: '2025',
            endDate: '2025',
            url: 'github.com/ananya-dev/querylens',
            bullets: [
              'Built an interactive viewer that parses EXPLAIN JSON plans and highlights sequential scans and join costs.',
              'Packaged the local demo environment with Docker Compose and sample indexing benchmarks.',
            ],
          },
        ],
      },
      {
        id: 'sec_skills',
        type: 'skills',
        label: 'Skills',
        visible: true,
        textContent:
          'Languages: TypeScript, JavaScript, Python, SQL · Frontend: React, Vite, Tailwind CSS, TanStack Query · Backend: Django REST Framework, PostgreSQL, Redis · Tooling: Docker, Git, pytest, Playwright',
        items: [],
      },
      {
        id: 'sec_edu',
        type: 'education',
        label: 'Education',
        visible: true,
        items: [
          {
            id: 'edu_1',
            title: 'B.E. in Computer Science and Engineering',
            subtitle: 'Anna University, Chennai',
            startDate: '2017',
            endDate: '2021',
            bullets: ['Relevant coursework: Data Structures, Operating Systems, Database Management Systems'],
          },
        ],
      },
      {
        id: 'sec_lang',
        type: 'languages',
        label: 'Languages',
        visible: true,
        textContent: 'English (Fluent) · Tamil (Native)',
        items: [],
      },
    ],
  };

  const applications: JobApplication[] = [
    {
      id: 'app_1',
      company: 'Stripe',
      role: 'Full Stack Engineer',
      location: 'Bengaluru',
      stage: 'Interview',
      appliedDate: isoAgo(10),
      interviewDate: new Date(now.getTime() + 3 * 86400000).toISOString().slice(0, 10),
      notes: 'System design and React state management screen coming up.',
      resumeId: 'demo_res_1',
    },
    {
      id: 'app_2',
      company: 'Linear',
      role: 'Product Engineer',
      location: 'Remote',
      workArrangement: 'Remote',
      priority: 'High',
      stage: 'Recruiter Screening',
      appliedDate: isoAgo(6),
      followUpDate: new Date(now.getTime() + 2 * 86400000).toISOString().slice(0, 10),
      notes: 'Highlighted QueryLens SQL visualizer in cover letter.',
      resumeId: 'demo_res_1',
    },
    {
      id: 'app_3',
      company: 'Vercel',
      role: 'Frontend Systems Engineer',
      location: 'Remote',
      stage: 'Applied',
      appliedDate: isoAgo(3),
      notes: 'Review Next.js caching semantics before follow-up.',
      resumeId: 'demo_res_1',
    },
    {
      id: 'app_4',
      company: 'Atlassian',
      role: 'Senior Software Engineer',
      location: 'Bengaluru',
      stage: 'Saved',
      appliedDate: isoAgo(1),
      notes: 'Tailor summary around cross-team API reliability.',
    },
  ];

  const roadmap: RoadmapMilestone[] = [
    {
      id: 'rm_1',
      title: 'Audit Resume & Core ATS Alignment',
      phase: 'Foundation',
      durationWeeks: 1,
      description: 'Tighten action verbs, verify contact info, and align keywords truthfully with target roles.',
      deliverable: 'Finalized ATS-standard resume draft',
      completed: true,
    },
    {
      id: 'rm_2',
      title: 'PostgreSQL Query Tuning & Indexing',
      phase: 'Core Mastery',
      durationWeeks: 2,
      description: 'Master composite indexes, EXPLAIN ANALYZE diagnostics, and connection pooling patterns.',
      deliverable: 'Write-up of 3 benchmarked query optimizations',
      completed: true,
    },
    {
      id: 'rm_3',
      title: 'Distributed Systems Design Drills',
      phase: 'Core Mastery',
      durationWeeks: 3,
      description: 'Practice rate limiters, async job queues, caching layers, and failure recovery tradeoffs.',
      deliverable: '4 documented architecture diagrams',
      completed: false,
    },
    {
      id: 'rm_4',
      title: 'Ship Polished Portfolio Case Study',
      phase: 'Portfolio',
      durationWeeks: 2,
      description: 'Publish QueryLens with architecture notes, trade-offs, and reproducible setup steps.',
      deliverable: 'Live static portfolio page',
      completed: false,
    },
    {
      id: 'rm_5',
      title: 'Behavioral STAR Story Bank',
      phase: 'Interview Readiness',
      durationWeeks: 1,
      description: 'Structure 6 concrete stories covering ownership, conflict resolution, and debugging incidents.',
      deliverable: 'Complete STAR response guide',
      completed: false,
    },
    {
      id: 'rm_6',
      title: 'Full Mock Technical Interviews',
      phase: 'Interview Readiness',
      durationWeeks: 2,
      description: 'Complete timed sessions in Interview Lab and review transcript feedback weekly.',
      deliverable: '3 scored mock interview reports',
      completed: false,
    },
  ];

  const atsHistory: ATSAnalysisRecord[] = [
    {
      id: 'ats_demo_1',
      createdAt: isoAgo(4),
      resumeId: 'demo_res_1',
      sourceName: demoResume.title,
      jobTitle: 'Full Stack Engineer',
      jobDescription: 'React, TypeScript, Python, Django, PostgreSQL, REST APIs, Docker, CI/CD, System Design',
      overallScore: 81,
      weights: { keywords: 30, skills: 20, experience: 20, structure: 15, readability: 10, education: 5 },
      categories: [
        { key: 'keywords', label: 'Keyword Coverage', score: 78, weight: 30, details: '7 of 9 extracted job keywords detected.' },
        { key: 'skills', label: 'Skills Alignment', score: 86, weight: 20, details: '6 of 7 recognized domain skills aligned.' },
        { key: 'experience', label: 'Experience Relevance', score: 80, weight: 20, details: 'Strong verbs and measurable API latency outcome present.' },
        { key: 'structure', label: 'Section Structure', score: 90, weight: 15, details: 'All essential sections detected cleanly.' },
        { key: 'readability', label: 'Readability', score: 85, weight: 10, details: 'Concise bullet structure with clear hierarchy.' },
        { key: 'education', label: 'Education Match', score: 92, weight: 5, details: 'Relevant CS degree detected.' },
      ],
      matchedKeywords: ['react', 'typescript', 'python', 'django', 'postgresql', 'rest', 'docker'],
      missingKeywords: ['ci/cd', 'system design'],
      criticalIssues: ['Consider clarifying automated CI/CD ownership if applicable to your past roles.'],
      improvementSuggestions: [
        'Add concrete context for deployment pipelines in your Kestrel Cloud Systems role.',
        'Include a short system architecture bullet under your QueryLens project.',
      ],
      sectionFeedback: [
        { section: 'Summary', status: 'Strong', note: 'Clear stack focus and role alignment.' },
        { section: 'Experience', status: 'Good', note: 'Add scope/context to the second role bullets where factual.' },
      ],
      jobComparisons: [
        { requirement: 'React & TypeScript production UI', alignment: 'Matched', evidence: 'Kestrel Cloud Systems & MetricFlow Analytics' },
        { requirement: 'Python / Django REST & PostgreSQL', alignment: 'Matched', evidence: 'Indexed endpoints & 42% API latency reduction' },
        { requirement: 'CI/CD & System Design', alignment: 'Partial', evidence: 'CI test automation mentioned; add architecture context if true.' },
      ],
      executiveSummary:
        'Strong foundational alignment with Full Stack Engineer requirements. Clarify architecture decisions and deployment workflow only where supported by real experience.',
      proposedRewrite:
        'Full stack software engineer experienced in shipping React and TypeScript interfaces backed by Python/Django REST APIs and PostgreSQL. Focused on measurable query optimization, automated testing, and reliable product delivery.',
      resumeSnapshot: '',
    },
  ];

  const coverLetters: CoverLetter[] = [
    {
      id: 'cl_demo_1',
      title: 'Linear — Product Engineer',
      company: 'Linear',
      role: 'Product Engineer',
      tone: 'Concise',
      updatedAt: isoAgo(5),
      content:
        'Dear Linear Hiring Team,\n\nI am writing to apply for the Product Engineer role. Over the past few years building React and TypeScript workflows backed by Django and PostgreSQL, I have focused on software that feels fast, calm, and reliable under real daily usage.\n\nMost recently at Kestrel Cloud Systems, I refactored slow REST endpoints and added composite PostgreSQL indexes, reducing average API response times by 42%. Outside work, I built QueryLens, an interactive SQL plan visualizer designed to help engineers understand query costs quickly.\n\nI admire Linear’s commitment to interface craft and technical rigor and would welcome the chance to discuss how my background fits your engineering team.\n\nBest regards,\nAnanya Krishnan',
    },
  ];

  const activity: ActivityEntry[] = [
    { id: uid('act'), action: 'Updated "Senior Full Stack Engineer — SaaS" resume', category: 'Resume', createdAt: isoAgo(1) },
    { id: uid('act'), action: 'Ran ATS analysis for Full Stack Engineer (81/100)', category: 'ATS', createdAt: isoAgo(4) },
    { id: uid('act'), action: 'Moved Stripe application to Interview stage', category: 'Pipeline', createdAt: isoAgo(5) },
    { id: uid('act'), action: 'Completed milestone: PostgreSQL Query Tuning & Indexing', category: 'Roadmap', createdAt: isoAgo(7) },
  ];

  return { demoProfile, demoResume, applications, roadmap, atsHistory, coverLetters, activity };
}

interface AppState {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  accounts: UserAccount[];
  currentUserId: string | null;
  resumes: Resume[];
  activeResumeId: string | null;
  atsHistory: ATSAnalysisRecord[];
  interviewHistory: InterviewSessionRecord[];
  applications: JobApplication[];
  coverLetters: CoverLetter[];
  roadmap: RoadmapMilestone[];
  skillAttempts: SkillAssessmentAttempt[];
  copilotMessages: CopilotMessage[];
  conversations: CopilotConversation[];
  activeConversationId: string | null;
  portfolio: PortfolioConfig;
  notifications: NotificationItem[];
  activity: ActivityEntry[];
  solvedProblemIds: string[];
  bookmarkedProblemIds: string[];
  practiceStreak: number;
  lastPracticeDate: string;
  aiConsentGiven: boolean;
  aiUsageCount: number;
  language: 'en' | 'ta';
  isHydrating: boolean;

  // UI Actions
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  markAllNotificationsRead: () => void;
  addNotification: (title: string, detail: string) => void;
  logActivity: (action: string, category: ActivityEntry['category']) => void;
  setAIConsent: (granted: boolean) => void;
  incrementAIUsage: () => void;
  setLanguage: (lang: 'en' | 'ta') => void;

  // Auth Actions
  hydrateFromBackend: () => Promise<void>;
  register: (email: string, password: string, fullName: string) => Promise<{ ok: boolean; error?: string }>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginDemo: () => Promise<void>;
  logout: () => void;
  verifyEmail: () => void;
  changePassword: (currentPwd: string, newPwd: string) => Promise<{ ok: boolean; error?: string }>;
  revokeSession: (sessionId: string) => void;
  deleteAccount: () => void;
  completeOnboarding: (data: OnboardingData) => void;
  updateProfile: (partial: Partial<OnboardingData>) => void;

  // Resume Actions
  createResume: (title?: string, templateId?: ResumeStyleSettings['templateId']) => Resume;
  setActiveResume: (id: string) => void;
  updateResume: (id: string, updater: (r: Resume) => Resume) => void;
  duplicateResume: (id: string) => void;
  deleteResume: (id: string) => void;
  saveResumeVersion: (id: string, label: string) => void;
  restoreResumeVersion: (resumeId: string, versionId: string) => void;

  // Feature Actions
  addATSRecord: (record: ATSAnalysisRecord) => void;
  deleteATSRecord: (id: string) => void;
  addInterviewRecord: (record: InterviewSessionRecord) => void;
  addApplication: (app: Omit<JobApplication, 'id'>) => void;
  updateApplication: (id: string, partial: Partial<JobApplication>) => void;
  moveApplicationStage: (id: string, stage: PipelineStage) => void;
  deleteApplication: (id: string) => void;
  saveCoverLetter: (cl: CoverLetter) => void;
  deleteCoverLetter: (id: string) => void;
  setRoadmap: (items: RoadmapMilestone[]) => void;
  toggleRoadmapMilestone: (id: string) => void;
  addRoadmapMilestone: (item: Omit<RoadmapMilestone, 'id'>) => void;
  updateRoadmapMilestone: (id: string, partial: Partial<RoadmapMilestone>) => void;
  deleteRoadmapMilestone: (id: string) => void;
  addSkillAttempt: (attempt: SkillAssessmentAttempt) => void;
  markProblemSolved: (problemId: string) => void;
  toggleProblemBookmark: (problemId: string) => void;
  addCopilotMessage: (role: 'user' | 'assistant', content: string) => void;
  clearCopilotMessages: () => void;
  createConversation: (mode?: CopilotMode, title?: string) => string;
  setActiveConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
  updateConversationMeta: (id: string, partial: Partial<CopilotConversation>) => void;
  addMessageToConversation: (convId: string, role: 'user' | 'assistant', content: string) => void;
  updatePortfolio: (partial: Partial<PortfolioConfig>) => void;
}

const initialPortfolio: PortfolioConfig = {
  headline: '',
  bio: 'Focused on designing reliable, user-centered software systems.',
  theme: 'modern-professional',
  showProjects: true,
  showExperience: true,
  showSkills: true,
  showEducation: true,
  showCertifications: true,
  includeEmail: false,
  includePhone: false,
  includeLocation: true,
  publicEnabled: false,
  seoTitle: '',
  seoDescription: '',
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      sidebarCollapsed: false,
      accounts: [],
      currentUserId: null,
      resumes: [],
      activeResumeId: null,
      atsHistory: [],
      interviewHistory: [],
      applications: [],
      coverLetters: [],
      roadmap: [],
      skillAttempts: [],
      copilotMessages: [],
      conversations: [],
      activeConversationId: null,
      portfolio: initialPortfolio,
      notifications: [
        {
          id: 'notif_welcome',
          title: 'Welcome to CareerPilot AI',
          detail: 'Start by polishing a resume in Resume Studio or running an ATS check.',
          createdAt: new Date().toISOString(),
          read: false,
        },
      ],
      activity: [],
      solvedProblemIds: [],
      bookmarkedProblemIds: [],
      practiceStreak: 0,
      lastPracticeDate: '',
      aiConsentGiven: true,
      aiUsageCount: 0,
      language: 'en',
      isHydrating: false,

      setTheme: (theme) => {
        set({ theme });
        if (get().currentUserId) backendSync.updateSettings({ theme });
      },
      toggleTheme: () =>
        set((s) => {
          const next = s.theme === 'dark' ? 'light' : 'dark';
          if (s.currentUserId) backendSync.updateSettings({ theme: next });
          return { theme: next };
        }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setAIConsent: (granted) => {
        set({ aiConsentGiven: granted });
        if (get().currentUserId) backendSync.updateSettings({ ai_consent_given: granted });
      },
      incrementAIUsage: () => set((s) => ({ aiUsageCount: s.aiUsageCount + 1 })),
      setLanguage: (lang) => {
        set({ language: lang });
        if (get().currentUserId) backendSync.updateSettings({ language: lang });
      },
      markAllNotificationsRead: () => {
        set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
        if (get().currentUserId) backendSync.markAllNotificationsRead();
      },
      addNotification: (title, detail) => {
        set((s) => ({
          notifications: [{ id: uid('notif'), title, detail, createdAt: new Date().toISOString(), read: false }, ...s.notifications].slice(0, 20),
        }));
        if (get().currentUserId) backendSync.addNotification(title, detail);
      },
      logActivity: (action, category) => {
        set((s) => ({
          activity: [{ id: uid('act'), action, category, createdAt: new Date().toISOString() }, ...s.activity].slice(0, 30),
        }));
        if (get().currentUserId) backendSync.logActivity(action, category);
      },

      hydrateFromBackend: async () => {
        if (!IS_REMOTE_BACKEND || !getAccessToken()) return;
        set({ isHydrating: true });
        try {
          const ws = await hydrateWorkspaceFromBackend();
          set((s) => ({
            accounts: [ws.account],
            currentUserId: ws.account.id,
            theme: ws.theme || s.theme,
            language: ws.language || s.language,
            aiConsentGiven: ws.aiConsentGiven ?? s.aiConsentGiven,
            resumes: ws.resumes,
            activeResumeId: ws.resumes[0]?.id || null,
            atsHistory: ws.atsHistory,
            interviewHistory: ws.interviewHistory,
            applications: ws.applications,
            coverLetters: ws.coverLetters,
            roadmap: ws.roadmap,
            skillAttempts: ws.skillAttempts,
            conversations: ws.conversations,
            activeConversationId: ws.conversations[0]?.id || null,
            portfolio: ws.portfolio || initialPortfolio,
            notifications: ws.notifications.length > 0 ? ws.notifications : s.notifications,
            activity: ws.activity,
            solvedProblemIds: ws.solvedProblemIds,
            bookmarkedProblemIds: ws.bookmarkedProblemIds,
            practiceStreak: ws.practiceStreak,
            lastPracticeDate: ws.lastPracticeDate,
            aiUsageCount: ws.aiUsageCount,
            isHydrating: false,
          }));
        } catch {
          clearAuthTokens();
          set({ currentUserId: null, accounts: [], isHydrating: false });
        }
      },

      register: async (email, password, fullName) => {
        const cleanEmail = email.trim().toLowerCase();
        if (IS_REMOTE_BACKEND) {
          try {
            await api.post('/auth/register/', {
              email: cleanEmail,
              password,
              full_name: fullName.trim(),
            });
            const tokRes = await api.post<{ access: string; refresh: string }>('/auth/token/', {
              email: cleanEmail,
              password,
            });
            setAuthTokens(tokRes.data.access, tokRes.data.refresh);
            await get().hydrateFromBackend();
            // Create a starter resume in PostgreSQL if none exist yet
            if (get().resumes.length === 0) {
              const user = get().accounts[0];
              if (user) {
                const starter = createStarterResume(user.profile, `${fullName.split(' ')[0] || 'My'} Resume`);
                starter.personal.email = cleanEmail;
                const saved = await backendSync.createResume(starter);
                if (saved) {
                  set({ resumes: [saved], activeResumeId: saved.id });
                } else {
                  set({ resumes: [starter], activeResumeId: starter.id });
                }
              }
            }
            get().logActivity('Created CareerPilot AI account', 'Account');
            return { ok: true };
          } catch (err) {
            return { ok: false, error: getApiErrorMessage(err) };
          }
        }

        if (get().accounts.some((a) => a.email === cleanEmail)) {
          return { ok: false, error: 'An account with this email already exists.' };
        }
        const passwordHash = await sha256Hex(`cp:${cleanEmail}:${password}`);
        const now = new Date().toISOString();
        const emptyProfile: OnboardingData = {
          fullName: fullName.trim(),
          headline: '',
          education: '',
          experienceLevel: 'Mid-Level (2-5 yrs)',
          currentRole: '',
          desiredRole: '',
          technicalSkills: [],
          softSkills: [],
          preferredIndustry: '',
          careerGoals: '',
          preferredLocation: '',
          learningAvailability: '4-6 hours / week',
          interviewConfidence: 3,
        };
        const account: UserAccount = {
          id: uid('usr'),
          email: cleanEmail,
          passwordHash,
          emailVerified: false,
          onboardingCompleted: false,
          createdAt: now,
          profile: emptyProfile,
          sessions: [
            {
              id: uid('sess'),
              device: 'Current Browser Session',
              createdAt: now,
              lastActive: now,
              current: true,
            },
          ],
        };
        const starter = createStarterResume(emptyProfile, `${fullName.split(' ')[0] || 'My'} Resume`);
        starter.personal.email = cleanEmail;
        set((s) => ({
          accounts: [...s.accounts, account],
          currentUserId: account.id,
          resumes: [starter],
          activeResumeId: starter.id,
          atsHistory: [],
          interviewHistory: [],
          applications: [],
          coverLetters: [],
          roadmap: [],
          skillAttempts: [],
          copilotMessages: [],
          activity: [{ id: uid('act'), action: 'Created CareerPilot AI account', category: 'Account', createdAt: now }],
        }));
        return { ok: true };
      },

      login: async (email, password) => {
        const cleanEmail = email.trim().toLowerCase();
        if (IS_REMOTE_BACKEND) {
          try {
            const tokRes = await api.post<{ access: string; refresh: string }>('/auth/token/', {
              email: cleanEmail,
              password,
            });
            setAuthTokens(tokRes.data.access, tokRes.data.refresh);
            await get().hydrateFromBackend();
            return { ok: true };
          } catch (err) {
            return { ok: false, error: getApiErrorMessage(err) || 'Invalid email or password.' };
          }
        }

        const acc = get().accounts.find((a) => a.email === cleanEmail);
        if (!acc) return { ok: false, error: 'No account found for this email.' };
        const hash = await sha256Hex(`cp:${cleanEmail}:${password}`);
        if (acc.passwordHash !== hash) return { ok: false, error: 'Incorrect password.' };
        const now = new Date().toISOString();
        const nextSession = {
          id: uid('sess'),
          device: 'Current Browser Session',
          createdAt: now,
          lastActive: now,
          current: true,
        };
        set((s) => ({
          currentUserId: acc.id,
          accounts: s.accounts.map((a) =>
            a.id === acc.id
              ? { ...a, sessions: [nextSession, ...a.sessions.map((ss) => ({ ...ss, current: false }))].slice(0, 6) }
              : a
          ),
        }));
        return { ok: true };
      },

      loginDemo: async () => {
        if (!DEMO_MODE_ENABLED) return;
        const { demoProfile, demoResume, applications, roadmap, atsHistory, coverLetters, activity } =
          createDemoWorkspaceData();
        const now = new Date().toISOString();
        const demoEmail = 'ananya.demo@careerpilot.local';
        const existing = get().accounts.find((a) => a.isDemo);
        const demoId = existing?.id || 'demo_user_account';
        const demoAccount: UserAccount = {
          id: demoId,
          email: demoEmail,
          passwordHash: await sha256Hex('demo-workspace'),
          emailVerified: true,
          onboardingCompleted: true,
          createdAt: now,
          isDemo: true,
          profile: demoProfile,
          sessions: [
            {
              id: 'demo_sess_1',
              device: 'Current Browser Session (Demo Workspace)',
              createdAt: now,
              lastActive: now,
              current: true,
            },
          ],
        };
        set((s) => ({
          accounts: existing
            ? s.accounts.map((a) => (a.isDemo ? demoAccount : a))
            : [...s.accounts, demoAccount],
          currentUserId: demoId,
          resumes: s.resumes.length > 0 && existing ? s.resumes : [demoResume],
          activeResumeId: s.resumes.length > 0 && existing ? s.activeResumeId || s.resumes[0].id : demoResume.id,
          applications: s.applications.length > 0 && existing ? s.applications : applications,
          roadmap: s.roadmap.length > 0 && existing ? s.roadmap : roadmap,
          atsHistory: s.atsHistory.length > 0 && existing ? s.atsHistory : atsHistory,
          coverLetters: s.coverLetters.length > 0 && existing ? s.coverLetters : coverLetters,
          activity: s.activity.length > 0 && existing ? s.activity : activity,
          portfolio: {
            ...s.portfolio,
            headline: demoProfile.headline,
            bio: 'Full stack software engineer building accessible React/TypeScript products and resilient Python/PostgreSQL APIs.',
            featuredResumeId: demoResume.id,
          },
        }));
      },

      logout: () => {
        dismissSyncError();
        clearAuthTokens();
        if (IS_REMOTE_BACKEND) {
          set({
            currentUserId: null,
            accounts: [],
            resumes: [],
            activeResumeId: null,
            atsHistory: [],
            interviewHistory: [],
            applications: [],
            coverLetters: [],
            roadmap: [],
            skillAttempts: [],
            conversations: [],
            activeConversationId: null,
            portfolio: initialPortfolio,
            activity: [],
            solvedProblemIds: [],
            bookmarkedProblemIds: [],
            practiceStreak: 0,
            lastPracticeDate: '',
          });
          return;
        }
        set({ currentUserId: null });
      },

      verifyEmail: () =>
        set((s) => ({
          accounts: s.accounts.map((a) => (a.id === s.currentUserId ? { ...a, emailVerified: true } : a)),
        })),

      changePassword: async (currentPwd, newPwd) => {
        if (IS_REMOTE_BACKEND) {
          try {
            await api.post('/auth/change-password/', {
              current_password: currentPwd,
              new_password: newPwd,
            });
            get().logActivity('Updated account password', 'Account');
            return { ok: true };
          } catch (err) {
            return { ok: false, error: getApiErrorMessage(err) };
          }
        }
        const uidNow = get().currentUserId;
        const acc = get().accounts.find((a) => a.id === uidNow);
        if (!acc) return { ok: false, error: 'Not signed in.' };
        const oldHash = await sha256Hex(`cp:${acc.email}:${currentPwd}`);
        if (acc.passwordHash !== oldHash && !acc.isDemo) {
          return { ok: false, error: 'Current password is incorrect.' };
        }
        const nextHash = await sha256Hex(`cp:${acc.email}:${newPwd}`);
        set((s) => ({
          accounts: s.accounts.map((a) => (a.id === uidNow ? { ...a, passwordHash: nextHash } : a)),
        }));
        get().logActivity('Updated account password', 'Account');
        return { ok: true };
      },

      revokeSession: (sessionId) =>
        set((s) => ({
          accounts: s.accounts.map((a) =>
            a.id === s.currentUserId ? { ...a, sessions: a.sessions.filter((ss) => ss.id !== sessionId) } : a
          ),
        })),

      deleteAccount: () => {
        if (IS_REMOTE_BACKEND) {
          backendSync.deleteAccount();
          dismissSyncError();
          clearAuthTokens();
        }
        set((s) => ({
          accounts: s.accounts.filter((a) => a.id !== s.currentUserId),
          currentUserId: null,
          resumes: [],
          activeResumeId: null,
          atsHistory: [],
          interviewHistory: [],
          applications: [],
          coverLetters: [],
          roadmap: [],
          skillAttempts: [],
          conversations: [],
          activeConversationId: null,
          copilotMessages: [],
          activity: [],
        }));
      },

      completeOnboarding: (data) => {
        const now = new Date().toISOString();
        set((s) => {
          const updatedResumes = s.resumes.map((r, idx) =>
            idx === 0
              ? {
                  ...r,
                  updatedAt: now,
                  personal: {
                    ...r.personal,
                    fullName: data.fullName || r.personal.fullName,
                    headline: data.headline || data.desiredRole || r.personal.headline,
                    location: data.preferredLocation || r.personal.location,
                  },
                }
              : r
          );
          const seedRoadmap: RoadmapMilestone[] =
            s.roadmap.length > 0
              ? s.roadmap
              : [
                  {
                    id: uid('rm'),
                    title: `Tailor Resume for ${data.desiredRole || 'Target Role'}`,
                    phase: 'Foundation',
                    durationWeeks: 1,
                    description: 'Refine summary, reorder key sections, and run an ATS check against a real job posting.',
                    deliverable: 'Targeted resume PDF & DOCX',
                    completed: false,
                  },
                  {
                    id: uid('rm'),
                    title: 'Strengthen Core Technical Skills',
                    phase: 'Core Mastery',
                    durationWeeks: 3,
                    description: `Focus ${data.learningAvailability || 'weekly study hours'} on ${data.technicalSkills.slice(0, 3).join(', ') || 'core domain fundamentals'}.`,
                    deliverable: 'Completed skill assessment tracks',
                    completed: false,
                  },
                  {
                    id: uid('rm'),
                    title: 'Build Portfolio Case Study',
                    phase: 'Portfolio',
                    durationWeeks: 2,
                    description: 'Document one flagship project with clear trade-offs and technical architecture.',
                    deliverable: 'Exported portfolio page',
                    completed: false,
                  },
                  {
                    id: uid('rm'),
                    title: 'Structured Mock Interviews',
                    phase: 'Interview Readiness',
                    durationWeeks: 2,
                    description: 'Complete behavioral and role-specific sessions in Interview Lab.',
                    deliverable: '2 reviewed interview transcripts',
                    completed: false,
                  },
                ];
          return {
            accounts: s.accounts.map((a) =>
              a.id === s.currentUserId ? { ...a, onboardingCompleted: true, profile: data } : a
            ),
            resumes: updatedResumes,
            roadmap: seedRoadmap,
            activity: [{ id: uid('act'), action: 'Completed personalized onboarding', category: 'Account', createdAt: now }, ...s.activity],
          };
        });
        if (IS_REMOTE_BACKEND) {
          backendSync.updateProfileAndPrefs(data, true);
          const first = get().resumes[0];
          if (first) backendSync.updateResume(first);
          const rm = get().roadmap;
          if (rm.length > 0) {
            backendSync.bulkReplaceRoadmap(rm).then((saved) => {
              if (saved) set({ roadmap: saved });
            });
          }
          backendSync.logActivity('Completed personalized onboarding', 'Account');
        }
      },

      updateProfile: (partial) => {
        set((s) => ({
          accounts: s.accounts.map((a) =>
            a.id === s.currentUserId ? { ...a, profile: { ...a.profile, ...partial } } : a
          ),
        }));
        if (IS_REMOTE_BACKEND) backendSync.updateProfileAndPrefs(partial);
      },

      createResume: (title, templateId) => {
        const user = get().accounts.find((a) => a.id === get().currentUserId);
        const profile = user?.profile || {
          fullName: 'Your Name',
          headline: '',
          education: '',
          experienceLevel: '',
          currentRole: '',
          desiredRole: '',
          technicalSkills: [],
          softSkills: [],
          preferredIndustry: '',
          careerGoals: '',
          preferredLocation: '',
          learningAvailability: '',
          interviewConfidence: 3,
        };
        const r = createStarterResume(profile, title || `Resume ${get().resumes.length + 1}`);
        if (user?.email) r.personal.email = user.email;
        if (templateId) r.style.templateId = templateId;
        set((s) => ({ resumes: [r, ...s.resumes], activeResumeId: r.id }));
        if (IS_REMOTE_BACKEND) {
          backendSync.createResume(r).then((saved) => {
            if (!saved) return;
            set((s) => ({
              resumes: s.resumes.map((x) => (x.id === r.id ? saved : x)),
              activeResumeId: s.activeResumeId === r.id ? saved.id : s.activeResumeId,
            }));
          });
        }
        get().logActivity(`Created resume "${r.title}"`, 'Resume');
        return r;
      },

      setActiveResume: (id) => set({ activeResumeId: id }),

      updateResume: (id, updater) => {
        let updated: Resume | undefined;
        set((s) => ({
          resumes: s.resumes.map((r) => {
            if (r.id !== id) return r;
            updated = { ...updater(r), updatedAt: new Date().toISOString() };
            return updated;
          }),
        }));
        if (updated && IS_REMOTE_BACKEND) {
          backendSync.updateResume(updated);
        }
      },

      duplicateResume: (id) => {
        const orig = get().resumes.find((r) => r.id === id);
        if (!orig) return;
        const copy: Resume = {
          ...JSON.parse(JSON.stringify(orig)),
          id: uid('res'),
          title: `${orig.title} (Copy)`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        set((s) => ({ resumes: [copy, ...s.resumes], activeResumeId: copy.id }));
        if (IS_REMOTE_BACKEND) {
          backendSync.createResume(copy).then((saved) => {
            if (!saved) return;
            set((s) => ({
              resumes: s.resumes.map((x) => (x.id === copy.id ? saved : x)),
              activeResumeId: s.activeResumeId === copy.id ? saved.id : s.activeResumeId,
            }));
          });
        }
        get().logActivity(`Duplicated "${orig.title}"`, 'Resume');
      },

      deleteResume: (id) => {
        set((s) => {
          const next = s.resumes.filter((r) => r.id !== id);
          return {
            resumes: next,
            activeResumeId: s.activeResumeId === id ? next[0]?.id || null : s.activeResumeId,
          };
        });
        if (IS_REMOTE_BACKEND) backendSync.deleteResume(id);
      },

      saveResumeVersion: (id, label) => {
        const r = get().resumes.find((x) => x.id === id);
        if (!r) return;
        const ver = {
          id: uid('ver'),
          label: label || `Snapshot ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          createdAt: new Date().toISOString(),
          personal: JSON.parse(JSON.stringify(r.personal)),
          sections: JSON.parse(JSON.stringify(r.sections)),
          style: JSON.parse(JSON.stringify(r.style)),
        };
        get().updateResume(id, (curr) => ({ ...curr, versions: [ver, ...curr.versions].slice(0, 15) }));
        if (IS_REMOTE_BACKEND) {
          backendSync.saveResumeVersion(id, ver.label, {
            personal: ver.personal,
            sections: ver.sections,
            style: ver.style,
          });
        }
        get().logActivity(`Saved version "${ver.label}"`, 'Resume');
      },

      restoreResumeVersion: (resumeId, versionId) => {
        const r = get().resumes.find((x) => x.id === resumeId);
        const ver = r?.versions.find((v) => v.id === versionId);
        if (!r || !ver) return;
        get().updateResume(resumeId, (curr) => ({
          ...curr,
          personal: JSON.parse(JSON.stringify(ver.personal)),
          sections: JSON.parse(JSON.stringify(ver.sections)),
          style: JSON.parse(JSON.stringify(ver.style)),
        }));
        get().logActivity(`Restored version "${ver.label}"`, 'Resume');
      },

      addATSRecord: (record) => {
        set((s) => ({ atsHistory: [record, ...s.atsHistory].slice(0, 30) }));
        if (IS_REMOTE_BACKEND) {
          backendSync.createATS(record).then((saved) => {
            if (!saved) return;
            set((s) => ({ atsHistory: s.atsHistory.map((r) => (r.id === record.id ? saved : r)) }));
          });
        }
        get().logActivity(`Completed ATS check for ${record.jobTitle} (${record.overallScore}/100)`, 'ATS');
      },
      deleteATSRecord: (id) => {
        set((s) => ({ atsHistory: s.atsHistory.filter((r) => r.id !== id) }));
        if (IS_REMOTE_BACKEND) backendSync.deleteATS(id);
      },

      addInterviewRecord: (record) => {
        set((s) => ({ interviewHistory: [record, ...s.interviewHistory].slice(0, 30) }));
        if (IS_REMOTE_BACKEND) {
          backendSync.createInterview(record).then((saved) => {
            if (!saved) return;
            set((s) => ({ interviewHistory: s.interviewHistory.map((r) => (r.id === record.id ? saved : r)) }));
          });
        }
        get().logActivity(`Completed ${record.config.mode} (${record.report.overallScore}/100)`, 'Interview');
      },

      addApplication: (app) => {
        const item = { ...app, id: uid('app') };
        set((s) => ({ applications: [item, ...s.applications] }));
        if (IS_REMOTE_BACKEND) {
          backendSync.createApplication(app).then((saved) => {
            if (!saved) return;
            set((s) => ({ applications: s.applications.map((a) => (a.id === item.id ? saved : a)) }));
          });
        }
        get().logActivity(`Added application: ${app.company} — ${app.role}`, 'Pipeline');
      },
      updateApplication: (id, partial) => {
        set((s) => ({ applications: s.applications.map((a) => (a.id === id ? { ...a, ...partial } : a)) }));
        if (IS_REMOTE_BACKEND) backendSync.updateApplication(id, partial);
      },
      moveApplicationStage: (id, stage) => {
        const app = get().applications.find((a) => a.id === id);
        set((s) => ({ applications: s.applications.map((a) => (a.id === id ? { ...a, stage } : a)) }));
        if (IS_REMOTE_BACKEND) backendSync.updateApplication(id, { stage });
        if (app && app.stage !== stage) {
          get().logActivity(`Moved ${app.company} to ${stage}`, 'Pipeline');
        }
      },
      deleteApplication: (id) => {
        set((s) => ({ applications: s.applications.filter((a) => a.id !== id) }));
        if (IS_REMOTE_BACKEND) backendSync.deleteApplication(id);
      },

      saveCoverLetter: (cl) => {
        set((s) => {
          const exists = s.coverLetters.some((x) => x.id === cl.id);
          return {
            coverLetters: exists
              ? s.coverLetters.map((x) => (x.id === cl.id ? cl : x))
              : [cl, ...s.coverLetters],
          };
        });
        if (IS_REMOTE_BACKEND) {
          backendSync.saveCoverLetter(cl).then((saved) => {
            if (!saved) return;
            set((s) => ({ coverLetters: s.coverLetters.map((x) => (x.id === cl.id ? saved : x)) }));
          });
        }
        get().logActivity(`Saved cover letter for ${cl.company}`, 'Cover Letter');
      },
      deleteCoverLetter: (id) => {
        set((s) => ({ coverLetters: s.coverLetters.filter((x) => x.id !== id) }));
        if (IS_REMOTE_BACKEND) backendSync.deleteCoverLetter(id);
      },

      setRoadmap: (items) => {
        set({ roadmap: items });
        if (IS_REMOTE_BACKEND) {
          backendSync.bulkReplaceRoadmap(items).then((saved) => {
            if (saved) set({ roadmap: saved });
          });
        }
        get().logActivity('Generated personalized career roadmap', 'Roadmap');
      },
      toggleRoadmapMilestone: (id) => {
        const curr = get().roadmap.find((m) => m.id === id);
        set((s) => ({
          roadmap: s.roadmap.map((m) => (m.id === id ? { ...m, completed: !m.completed } : m)),
        }));
        if (curr && IS_REMOTE_BACKEND) {
          backendSync.updateRoadmapMilestone(id, { completed: !curr.completed });
        }
      },
      addRoadmapMilestone: (item) => {
        const tempId = uid('rm');
        set((s) => ({ roadmap: [...s.roadmap, { ...item, id: tempId }] }));
        if (IS_REMOTE_BACKEND) {
          backendSync.createRoadmapMilestone(item).then((saved) => {
            if (!saved) return;
            set((s) => ({ roadmap: s.roadmap.map((m) => (m.id === tempId ? saved : m)) }));
          });
        }
      },
      updateRoadmapMilestone: (id, partial) => {
        set((s) => ({
          roadmap: s.roadmap.map((m) => (m.id === id ? { ...m, ...partial } : m)),
        }));
        if (IS_REMOTE_BACKEND) backendSync.updateRoadmapMilestone(id, partial);
      },
      deleteRoadmapMilestone: (id) => {
        set((s) => ({ roadmap: s.roadmap.filter((m) => m.id !== id) }));
        if (IS_REMOTE_BACKEND) backendSync.deleteRoadmapMilestone(id);
      },

      addSkillAttempt: (attempt) => {
        set((s) => ({ skillAttempts: [attempt, ...s.skillAttempts].slice(0, 30) }));
        if (IS_REMOTE_BACKEND) {
          backendSync.createSkillAttempt(attempt).then((saved) => {
            if (!saved) return;
            set((s) => ({ skillAttempts: s.skillAttempts.map((x) => (x.id === attempt.id ? saved : x)) }));
          });
        }
        get().logActivity(`Scored ${attempt.score}/${attempt.total} on ${attempt.track}`, 'Coding');
      },

      markProblemSolved: (problemId) => {
        set((s) => {
          const today = new Date().toISOString().slice(0, 10);
          const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
          const nextStreak =
            s.lastPracticeDate === today
              ? s.practiceStreak
              : s.lastPracticeDate === yesterday
              ? s.practiceStreak + 1
              : 1;
          return {
            solvedProblemIds: s.solvedProblemIds.includes(problemId)
              ? s.solvedProblemIds
              : [...s.solvedProblemIds, problemId],
            practiceStreak: nextStreak,
            lastPracticeDate: today,
          };
        });
        if (IS_REMOTE_BACKEND) {
          const st = get();
          backendSync.syncCodingProgress({
            solvedProblemIds: st.solvedProblemIds,
            bookmarkedProblemIds: st.bookmarkedProblemIds,
            practiceStreak: st.practiceStreak,
            lastPracticeDate: st.lastPracticeDate,
          });
        }
      },

      toggleProblemBookmark: (problemId) => {
        set((s) => ({
          bookmarkedProblemIds: s.bookmarkedProblemIds.includes(problemId)
            ? s.bookmarkedProblemIds.filter((id) => id !== problemId)
            : [...s.bookmarkedProblemIds, problemId],
        }));
        if (IS_REMOTE_BACKEND) {
          const st = get();
          backendSync.syncCodingProgress({
            solvedProblemIds: st.solvedProblemIds,
            bookmarkedProblemIds: st.bookmarkedProblemIds,
            practiceStreak: st.practiceStreak,
            lastPracticeDate: st.lastPracticeDate,
          });
        }
      },

      addCopilotMessage: (role, content) =>
        set((s) => ({
          copilotMessages: [...s.copilotMessages, { id: uid('msg'), role, content, createdAt: new Date().toISOString() }].slice(-60),
        })),
      clearCopilotMessages: () => set({ copilotMessages: [] }),

      createConversation: (mode = 'Career Advisor', title = 'New conversation') => {
        const id = uid('conv');
        const now = new Date().toISOString();
        const conv: CopilotConversation = { id, title, mode, createdAt: now, updatedAt: now, messages: [] };
        set((s) => ({ conversations: [conv, ...s.conversations], activeConversationId: id }));
        if (IS_REMOTE_BACKEND) {
          backendSync.createConversation({ mode, title }).then((saved) => {
            if (!saved) return;
            set((s) => ({
              conversations: s.conversations.map((c) => (c.id === id ? { ...saved, messages: c.messages } : c)),
              activeConversationId: s.activeConversationId === id ? saved.id : s.activeConversationId,
            }));
          });
        }
        return id;
      },
      setActiveConversation: (id) => set({ activeConversationId: id }),
      renameConversation: (id, title) => {
        set((s) => ({
          conversations: s.conversations.map((c) => (c.id === id ? { ...c, title } : c)),
        }));
        if (IS_REMOTE_BACKEND) backendSync.updateConversation(id, { title });
      },
      deleteConversation: (id) => {
        set((s) => {
          const next = s.conversations.filter((c) => c.id !== id);
          return {
            conversations: next,
            activeConversationId: s.activeConversationId === id ? next[0]?.id || null : s.activeConversationId,
          };
        });
        if (IS_REMOTE_BACKEND) backendSync.deleteConversation(id);
      },
      updateConversationMeta: (id, partial) => {
        set((s) => ({
          conversations: s.conversations.map((c) => (c.id === id ? { ...c, ...partial } : c)),
        }));
        if (IS_REMOTE_BACKEND) backendSync.updateConversation(id, partial);
      },
      addMessageToConversation: (convId, role, content) => {
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  updatedAt: new Date().toISOString(),
                  messages: [
                    ...c.messages,
                    { id: uid('msg'), role, content, createdAt: new Date().toISOString() },
                  ].slice(-80),
                }
              : c
          ),
        }));
        if (IS_REMOTE_BACKEND) backendSync.addConversationMessage(convId, role, content);
      },

      updatePortfolio: (partial) => {
        set((s) => ({ portfolio: { ...s.portfolio, ...partial } }));
        if (IS_REMOTE_BACKEND) backendSync.updatePortfolio(partial);
      },
    }),
    {
      name: 'careerpilot-ai-store-v2',
      partialize: (state) => {
        // When connected to the Django/Neon PostgreSQL backend, persist ONLY UI preferences locally.
        if (IS_REMOTE_BACKEND) {
          return {
            theme: state.theme,
            sidebarCollapsed: state.sidebarCollapsed,
            language: state.language,
          };
        }
        return state;
      },
    }
  )
);

export function computeProfileCompletion(profile?: OnboardingData): number {
  if (!profile) return 0;
  const checks = [
    Boolean(profile.fullName.trim()),
    Boolean(profile.headline.trim()),
    Boolean(profile.education.trim()),
    Boolean(profile.currentRole.trim()),
    Boolean(profile.desiredRole.trim()),
    profile.technicalSkills.length > 0,
    Boolean(profile.preferredIndustry.trim()),
    Boolean(profile.careerGoals.trim()),
    Boolean(profile.preferredLocation.trim()),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export interface ReadinessBreakdown {
  total: number;
  profileScore: number;
  resumeScore: number;
  atsScore: number;
  interviewScore: number;
  roadmapScore: number;
}

export function computeCareerReadiness(state: {
  profile?: OnboardingData;
  resumes: Resume[];
  atsHistory: ATSAnalysisRecord[];
  interviewHistory: InterviewSessionRecord[];
  roadmap: RoadmapMilestone[];
}): ReadinessBreakdown {
  const profileScore = computeProfileCompletion(state.profile);
  const firstResume = state.resumes[0];
  const visibleCount = firstResume ? firstResume.sections.filter((s) => s.visible && (s.textContent?.trim() || s.items.length > 0)).length : 0;
  const resumeScore = firstResume ? Math.min(100, Math.round((visibleCount / 5) * 100)) : 0;
  const atsScore = state.atsHistory.length > 0 ? state.atsHistory[0].overallScore : 0;
  const interviewScore = state.interviewHistory.length > 0 ? state.interviewHistory[0].report.overallScore : 0;
  const roadmapScore =
    state.roadmap.length > 0
      ? Math.round((state.roadmap.filter((m) => m.completed).length / state.roadmap.length) * 100)
      : 0;

  // Transparent weighted composite: Profile 15% + Resume 25% + ATS 25% + Interview 20% + Roadmap 15%
  const total = Math.round(
    profileScore * 0.15 + resumeScore * 0.25 + atsScore * 0.25 + interviewScore * 0.2 + roadmapScore * 0.15
  );
  return { total, profileScore, resumeScore, atsScore, interviewScore, roadmapScore };
}
