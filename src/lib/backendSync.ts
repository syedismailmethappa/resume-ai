import { api, IS_REMOTE_BACKEND, getApiErrorMessage } from '@/src/lib/api';
import type {
  ActivityEntry,
  ATSAnalysisRecord,
  CopilotConversation,
  CopilotMode,
  CoverLetter,
  InterviewSessionRecord,
  JobApplication,
  NotificationItem,
  OnboardingData,
  PortfolioConfig,
  Resume,
  ResumeVersion,
  RoadmapMilestone,
  SkillAssessmentAttempt,
  ThemeMode,
  UserAccount,
} from '@/src/types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value?: string | null): value is string {
  return Boolean(value && UUID_RE.test(value));
}

function toDateOnly(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function extractList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { results?: unknown }).results)) {
    return (data as { results: T[] }).results;
  }
  return [];
}

// --- Mappers ---

export interface BackendMe {
  id: string;
  email: string;
  full_name: string;
  is_verified: boolean;
  onboarding_completed: boolean;
  created_at: string;
  profile?: {
    headline?: string;
    education?: string;
    experience_level?: string;
    current_role?: string;
    desired_role?: string;
    technical_skills?: string[];
    soft_skills?: string[];
    preferred_location?: string;
    career_goals?: string;
  };
  preferences?: {
    preferred_industry?: string;
    learning_availability?: string;
    interview_confidence?: number;
  };
  settings?: {
    theme?: ThemeMode;
    language?: 'en' | 'ta';
    ai_consent_given?: boolean;
  };
}

export function mapMeToAccount(me: BackendMe): UserAccount {
  const now = new Date().toISOString();
  return {
    id: me.id,
    email: me.email,
    passwordHash: 'remote-jwt',
    emailVerified: Boolean(me.is_verified),
    onboardingCompleted: Boolean(me.onboarding_completed),
    createdAt: me.created_at || now,
    profile: {
      fullName: me.full_name || '',
      headline: me.profile?.headline || '',
      education: me.profile?.education || '',
      experienceLevel: me.profile?.experience_level || 'Mid-Level (2-5 yrs)',
      currentRole: me.profile?.current_role || '',
      desiredRole: me.profile?.desired_role || '',
      technicalSkills: Array.isArray(me.profile?.technical_skills) ? me.profile!.technical_skills! : [],
      softSkills: Array.isArray(me.profile?.soft_skills) ? me.profile!.soft_skills! : [],
      preferredIndustry: me.preferences?.preferred_industry || '',
      careerGoals: me.profile?.career_goals || '',
      preferredLocation: me.profile?.preferred_location || '',
      learningAvailability: me.preferences?.learning_availability || '4-6 hours / week',
      interviewConfidence: me.preferences?.interview_confidence || 3,
    },
    sessions: [
      {
        id: 'remote_current',
        device: 'Current Browser Session (Authenticated via Django JWT)',
        createdAt: me.created_at || now,
        lastActive: now,
        current: true,
      },
    ],
  };
}

function mapResumeFromBackend(row: Record<string, unknown>): Resume {
  const versions = Array.isArray(row.versions) ? (row.versions as Array<Record<string, unknown>>) : [];
  const personal = (row.personal_info || {}) as Resume['personal'];
  const style = (row.style_settings || {}) as Resume['style'];
  return {
    id: String(row.id),
    title: String(row.title || 'Untitled Resume'),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
    personal: {
      fullName: personal.fullName || '',
      headline: personal.headline || '',
      email: personal.email || '',
      phone: personal.phone || '',
      location: personal.location || '',
      website: personal.website || '',
      linkedin: personal.linkedin || '',
      github: personal.github || '',
    },
    sections: Array.isArray(row.sections) ? (row.sections as Resume['sections']) : [],
    style: {
      templateId: (style.templateId || row.template_id || 'modern-professional') as Resume['style']['templateId'],
      fontFamily: style.fontFamily || 'Plus Jakarta Sans',
      fontSize: style.fontSize || 'md',
      lineSpacing: style.lineSpacing || 'normal',
      margins: style.margins || 'normal',
      accentColor: style.accentColor || '#4f46e5',
      pageSize: style.pageSize || 'A4',
    },
    versions: versions.map((v): ResumeVersion => {
      const snap = (v.snapshot || {}) as {
        personal?: Resume['personal'];
        sections?: Resume['sections'];
        style?: Resume['style'];
      };
      return {
        id: String(v.id),
        label: String(v.label || 'Snapshot'),
        createdAt: String(v.created_at || new Date().toISOString()),
        personal: snap.personal || personal,
        sections: Array.isArray(snap.sections) ? snap.sections : [],
        style: snap.style || style,
      };
    }),
  };
}

function resumeToPayload(r: Resume) {
  return {
    title: r.title,
    template_id: r.style.templateId,
    personal_info: r.personal,
    sections: r.sections,
    style_settings: r.style,
  };
}

function mapATSFromBackend(row: Record<string, unknown>): ATSAnalysisRecord {
  return {
    id: String(row.id),
    createdAt: String(row.created_at || new Date().toISOString()),
    resumeId: row.resume ? String(row.resume) : undefined,
    sourceName: String(row.source_name || 'Resume'),
    jobTitle: String(row.job_title || 'Target Role'),
    jobDescription: String(row.job_description || ''),
    overallScore: Number(row.overall_score || 0),
    weights: (row.weights || { keywords: 30, skills: 20, experience: 20, structure: 15, readability: 10, education: 5 }) as ATSAnalysisRecord['weights'],
    categories: Array.isArray(row.categories) ? (row.categories as ATSAnalysisRecord['categories']) : [],
    matchedKeywords: Array.isArray(row.matched_keywords) ? (row.matched_keywords as string[]) : [],
    missingKeywords: Array.isArray(row.missing_keywords) ? (row.missing_keywords as string[]) : [],
    criticalIssues: Array.isArray(row.critical_issues) ? (row.critical_issues as string[]) : [],
    improvementSuggestions: Array.isArray(row.recommendations) ? (row.recommendations as string[]) : [],
    sectionFeedback: Array.isArray(row.section_feedback) ? (row.section_feedback as ATSAnalysisRecord['sectionFeedback']) : [],
    jobComparisons: Array.isArray(row.job_comparisons) ? (row.job_comparisons as ATSAnalysisRecord['jobComparisons']) : [],
    executiveSummary: String(row.executive_summary || ''),
    proposedRewrite: String(row.proposed_rewrite || ''),
    resumeSnapshot: String(row.resume_snapshot || ''),
  };
}

function mapInterviewFromBackend(row: Record<string, unknown>): InterviewSessionRecord {
  const cfg = (row.config || {}) as Partial<InterviewSessionRecord['config']>;
  return {
    id: String(row.id),
    createdAt: String(row.created_at || new Date().toISOString()),
    config: {
      mode: (cfg.mode || row.mode || 'Technical Interview') as InterviewSessionRecord['config']['mode'],
      jobRole: String(cfg.jobRole || row.job_role || ''),
      experienceLevel: (cfg.experienceLevel || row.experience_level || 'Mid-Level (2-5 yrs)') as InterviewSessionRecord['config']['experienceLevel'],
      difficulty: (cfg.difficulty || row.difficulty || 'Standard') as InterviewSessionRecord['config']['difficulty'],
      durationMinutes: Number(cfg.durationMinutes || 15),
      questionCount: Number(cfg.questionCount || 5),
      language: (cfg.language || row.language || 'en') as 'en' | 'ta',
      resumeContext: String(cfg.resumeContext || ''),
      jobDescription: String(cfg.jobDescription || ''),
      inputMode: (cfg.inputMode || 'text') as 'text' | 'voice',
      realisticMode: Boolean(cfg.realisticMode),
    },
    turns: Array.isArray(row.transcript) ? (row.transcript as InterviewSessionRecord['turns']) : [],
    report: (row.report || {}) as InterviewSessionRecord['report'],
    durationSeconds: Number(row.duration_seconds || 0),
  };
}

function mapApplicationFromBackend(row: Record<string, unknown>): JobApplication {
  return {
    id: String(row.id),
    company: String(row.company || ''),
    role: String(row.role || ''),
    location: String(row.location || ''),
    workArrangement: row.work_arrangement ? (row.work_arrangement as JobApplication['workArrangement']) : undefined,
    salary: row.salary ? String(row.salary) : undefined,
    stage: (row.stage || 'Saved') as JobApplication['stage'],
    priority: (row.priority || 'Medium') as JobApplication['priority'],
    appliedDate: String(row.applied_date || row.created_at || new Date().toISOString().slice(0, 10)),
    interviewDate: row.interview_date ? String(row.interview_date) : undefined,
    followUpDate: row.follow_up_date ? String(row.follow_up_date) : undefined,
    recruiterName: row.recruiter_name ? String(row.recruiter_name) : undefined,
    recruiterEmail: row.recruiter_email ? String(row.recruiter_email) : undefined,
    url: row.job_url ? String(row.job_url) : undefined,
    jobDescription: row.job_description ? String(row.job_description) : undefined,
    resumeId: row.resume_id ? String(row.resume_id) : undefined,
    coverLetterId: row.cover_letter_id ? String(row.cover_letter_id) : undefined,
    notes: String(row.notes || ''),
    timeline: Array.isArray(row.timeline) ? (row.timeline as JobApplication['timeline']) : [],
  };
}

function applicationToPayload(app: Partial<JobApplication>) {
  const payload: Record<string, unknown> = {};
  if (app.company !== undefined) payload.company = app.company;
  if (app.role !== undefined) payload.role = app.role;
  if (app.location !== undefined) payload.location = app.location;
  if (app.workArrangement !== undefined) payload.work_arrangement = app.workArrangement || '';
  if (app.salary !== undefined) payload.salary = app.salary || '';
  if (app.stage !== undefined) payload.stage = app.stage;
  if (app.priority !== undefined) payload.priority = app.priority || 'Medium';
  if (app.appliedDate !== undefined) payload.applied_date = toDateOnly(app.appliedDate);
  if (app.interviewDate !== undefined) payload.interview_date = toDateOnly(app.interviewDate);
  if (app.followUpDate !== undefined) payload.follow_up_date = toDateOnly(app.followUpDate);
  if (app.recruiterName !== undefined) payload.recruiter_name = app.recruiterName || '';
  if (app.recruiterEmail !== undefined) payload.recruiter_email = app.recruiterEmail || '';
  if (app.url !== undefined) payload.job_url = app.url || '';
  if (app.jobDescription !== undefined) payload.job_description = app.jobDescription || '';
  if (app.resumeId !== undefined) payload.resume_id = isUuid(app.resumeId) ? app.resumeId : null;
  if (app.coverLetterId !== undefined) payload.cover_letter_id = isUuid(app.coverLetterId) ? app.coverLetterId : null;
  if (app.notes !== undefined) payload.notes = app.notes || '';
  if (app.timeline !== undefined) payload.timeline = app.timeline || [];
  return payload;
}

function mapCoverLetterFromBackend(row: Record<string, unknown>): CoverLetter {
  return {
    id: String(row.id),
    title: String(row.title || 'Cover Letter'),
    company: String(row.company || ''),
    role: String(row.role || ''),
    applicantName: row.applicant_name ? String(row.applicant_name) : undefined,
    relevantExperience: row.relevant_experience ? String(row.relevant_experience) : undefined,
    jobDescription: row.job_description ? String(row.job_description) : undefined,
    tone: (row.tone || 'Professional') as CoverLetter['tone'],
    length: (row.length || 'Standard') as CoverLetter['length'],
    content: String(row.content || ''),
    updatedAt: String(row.updated_at || new Date().toISOString()),
    versions: Array.isArray(row.versions) ? (row.versions as CoverLetter['versions']) : [],
  };
}

function mapRoadmapFromBackend(row: Record<string, unknown>): RoadmapMilestone {
  return {
    id: String(row.id),
    title: String(row.title || ''),
    phase: (row.phase || 'Foundation') as RoadmapMilestone['phase'],
    durationWeeks: Number(row.duration_weeks || 2),
    description: String(row.description || ''),
    deliverable: String(row.deliverable || ''),
    dueDate: row.due_date ? String(row.due_date) : undefined,
    completed: Boolean(row.completed),
  };
}

function mapAssessmentFromBackend(row: Record<string, unknown>): SkillAssessmentAttempt {
  return {
    id: String(row.id),
    track: String(row.track || ''),
    difficulty: row.difficulty ? String(row.difficulty) : undefined,
    score: Number(row.score || 0),
    total: Number(row.total || 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    weakTopics: Array.isArray(row.weak_topics) ? (row.weak_topics as string[]) : [],
  };
}

function mapConversationFromBackend(row: Record<string, unknown>): CopilotConversation {
  const msgs = Array.isArray(row.messages) ? (row.messages as Array<Record<string, unknown>>) : [];
  return {
    id: String(row.id),
    title: String(row.title || 'New conversation'),
    mode: (row.mode || 'Career Advisor') as CopilotMode,
    attachedResumeId: row.attached_resume_id ? String(row.attached_resume_id) : undefined,
    attachedInterviewId: row.attached_interview_id ? String(row.attached_interview_id) : undefined,
    attachedJobDescription: row.attached_job_description ? String(row.attached_job_description) : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
    messages: msgs.map((m) => ({
      id: String(m.id),
      role: (m.role || 'user') as 'user' | 'assistant',
      content: String(m.content || ''),
      createdAt: String(m.created_at || new Date().toISOString()),
    })),
  };
}

function mapPortfolioFromBackend(row: Record<string, unknown>): PortfolioConfig {
  return {
    headline: String(row.headline || ''),
    bio: String(row.bio || ''),
    theme: (row.theme || 'modern-professional') as PortfolioConfig['theme'],
    showProjects: row.show_projects !== false,
    showExperience: row.show_experience !== false,
    showSkills: row.show_skills !== false,
    showEducation: row.show_education !== false,
    showCertifications: row.show_certifications !== false,
    includeEmail: Boolean(row.include_email),
    includePhone: Boolean(row.include_phone),
    includeLocation: row.include_location !== false,
    publicEnabled: Boolean(row.public_enabled),
    seoTitle: String(row.seo_title || ''),
    seoDescription: String(row.seo_description || ''),
    featuredResumeId: row.featured_resume_id ? String(row.featured_resume_id) : undefined,
  };
}

// --- Hydration ---

export interface HydratedWorkspace {
  account: UserAccount;
  theme?: ThemeMode;
  language?: 'en' | 'ta';
  aiConsentGiven?: boolean;
  resumes: Resume[];
  atsHistory: ATSAnalysisRecord[];
  interviewHistory: InterviewSessionRecord[];
  applications: JobApplication[];
  coverLetters: CoverLetter[];
  roadmap: RoadmapMilestone[];
  skillAttempts: SkillAssessmentAttempt[];
  conversations: CopilotConversation[];
  portfolio: PortfolioConfig | null;
  notifications: NotificationItem[];
  activity: ActivityEntry[];
  solvedProblemIds: string[];
  bookmarkedProblemIds: string[];
  practiceStreak: number;
  lastPracticeDate: string;
  aiUsageCount: number;
}

export async function hydrateWorkspaceFromBackend(): Promise<HydratedWorkspace> {
  const meRes = await api.get<BackendMe>('/auth/me/');
  const account = mapMeToAccount(meRes.data);

  const [
    resumesRes,
    atsRes,
    interviewsRes,
    appsRes,
    clRes,
    roadmapRes,
    assessRes,
    convsRes,
    portfolioRes,
    notifsRes,
    activityRes,
    codingRes,
    usageRes,
  ] = await Promise.allSettled([
    api.get('/resumes/'),
    api.get('/ats/'),
    api.get('/interviews/'),
    api.get('/applications/'),
    api.get('/cover-letters/'),
    api.get('/roadmap/'),
    api.get('/assessments/'),
    api.get('/ai/conversations/'),
    api.get('/portfolios/me/'),
    api.get('/notifications/'),
    api.get('/activity/'),
    api.get('/coding-progress/me/'),
    api.get('/ai/usage/'),
  ]);

  const resumes =
    resumesRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(resumesRes.value.data).map(mapResumeFromBackend)
      : [];
  const atsHistory =
    atsRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(atsRes.value.data).map(mapATSFromBackend)
      : [];
  const interviewHistory =
    interviewsRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(interviewsRes.value.data).map(mapInterviewFromBackend)
      : [];
  const applications =
    appsRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(appsRes.value.data).map(mapApplicationFromBackend)
      : [];
  const coverLetters =
    clRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(clRes.value.data).map(mapCoverLetterFromBackend)
      : [];
  const roadmap =
    roadmapRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(roadmapRes.value.data).map(mapRoadmapFromBackend)
      : [];
  const skillAttempts =
    assessRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(assessRes.value.data).map(mapAssessmentFromBackend)
      : [];
  const conversations =
    convsRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(convsRes.value.data).map(mapConversationFromBackend)
      : [];
  const portfolio =
    portfolioRes.status === 'fulfilled'
      ? mapPortfolioFromBackend(portfolioRes.value.data as Record<string, unknown>)
      : null;
  const notifications =
    notifsRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(notifsRes.value.data).map((n) => ({
          id: String(n.id),
          title: String(n.title || ''),
          detail: String(n.detail || ''),
          createdAt: String(n.created_at || new Date().toISOString()),
          read: Boolean(n.read),
        }))
      : [];
  const activity =
    activityRes.status === 'fulfilled'
      ? extractList<Record<string, unknown>>(activityRes.value.data).map((a) => ({
          id: String(a.id),
          action: String(a.action || ''),
          category: (a.category || 'Account') as ActivityEntry['category'],
          createdAt: String(a.created_at || new Date().toISOString()),
        }))
      : [];

  const codingData =
    codingRes.status === 'fulfilled' ? (codingRes.value.data as Record<string, unknown>) : {};
  const usageData =
    usageRes.status === 'fulfilled' ? (usageRes.value.data as { total_requests?: number }) : {};

  return {
    account,
    theme: meRes.data.settings?.theme,
    language: meRes.data.settings?.language,
    aiConsentGiven: meRes.data.settings?.ai_consent_given,
    resumes,
    atsHistory,
    interviewHistory,
    applications,
    coverLetters,
    roadmap,
    skillAttempts,
    conversations,
    portfolio,
    notifications,
    activity,
    solvedProblemIds: Array.isArray(codingData.solved_slugs) ? (codingData.solved_slugs as string[]) : [],
    bookmarkedProblemIds: Array.isArray(codingData.bookmarked_slugs) ? (codingData.bookmarked_slugs as string[]) : [],
    practiceStreak: Number(codingData.practice_streak || 0),
    lastPracticeDate: String(codingData.last_practice_date || ''),
    aiUsageCount: Number(usageData.total_requests || 0),
  };
}

// --- Observable sync status & retry queue (prevents silent data loss) ---

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface SyncState {
  status: SyncStatus;
  inFlight: number;
  failedCount: number;
  lastError: string | null;
  lastErrorLabel: string | null;
  lastSavedAt: string | null;
}

interface FailedSyncOp {
  id: string;
  label: string;
  retry: () => Promise<boolean>;
}

const syncListeners = new Set<(state: SyncState) => void>();
const failedOps: FailedSyncOp[] = [];
let inFlightCount = 0;
let lastSavedAt: string | null = null;
let lastError: string | null = null;
let lastErrorLabel: string | null = null;
let savedResetTimer: ReturnType<typeof setTimeout> | null = null;

function computeSyncStatus(): SyncStatus {
  if (inFlightCount > 0) return 'saving';
  if (failedOps.length > 0) return 'error';
  if (lastSavedAt) return 'saved';
  return 'idle';
}

export function getSyncState(): SyncState {
  return {
    status: computeSyncStatus(),
    inFlight: inFlightCount,
    failedCount: failedOps.length,
    lastError,
    lastErrorLabel,
    lastSavedAt,
  };
}

function emitSyncState() {
  const snapshot = getSyncState();
  syncListeners.forEach((fn) => fn(snapshot));
}

export function subscribeSyncState(listener: (state: SyncState) => void): () => void {
  syncListeners.add(listener);
  listener(getSyncState());
  return () => {
    syncListeners.delete(listener);
  };
}

export function dismissSyncError() {
  failedOps.length = 0;
  lastError = null;
  lastErrorLabel = null;
  emitSyncState();
}

function markSaved() {
  lastSavedAt = new Date().toISOString();
  if (savedResetTimer) clearTimeout(savedResetTimer);
  savedResetTimer = setTimeout(() => {
    if (inFlightCount === 0 && failedOps.length === 0) {
      lastSavedAt = null;
      emitSyncState();
    }
  }, 4000);
}

function queueFailedOp(label: string, err: unknown, retry: () => Promise<boolean>, dedupeKey?: string) {
  const message = getApiErrorMessage(err);
  lastError = message;
  lastErrorLabel = label;
  const id = dedupeKey || `${label}:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`;
  const existingIdx = dedupeKey ? failedOps.findIndex((o) => o.id === dedupeKey) : -1;
  const op: FailedSyncOp = { id, label, retry };
  if (existingIdx >= 0) failedOps[existingIdx] = op;
  else failedOps.push(op);
  if (failedOps.length > 25) failedOps.shift();
  if (!import.meta.env.PROD) {
    console.warn(`[sync:${label}]`, message);
  }
}

function safeRun(label: string, fn: () => Promise<unknown>, dedupeKey?: string) {
  if (!IS_REMOTE_BACKEND) return;
  inFlightCount += 1;
  emitSyncState();
  fn()
    .then(() => {
      if (dedupeKey) {
        const idx = failedOps.findIndex((o) => o.id === dedupeKey);
        if (idx >= 0) failedOps.splice(idx, 1);
      }
      if (failedOps.length === 0) {
        lastError = null;
        lastErrorLabel = null;
      }
      markSaved();
    })
    .catch((err) => {
      queueFailedOp(
        label,
        err,
        async () => {
          await fn();
          return true;
        },
        dedupeKey
      );
    })
    .finally(() => {
      inFlightCount = Math.max(0, inFlightCount - 1);
      emitSyncState();
    });
}

async function trackedCreate<T>(label: string, fn: () => Promise<T>, dedupeKey?: string): Promise<T | null> {
  if (!IS_REMOTE_BACKEND) return null;
  inFlightCount += 1;
  emitSyncState();
  try {
    const result = await fn();
    if (failedOps.length === 0) {
      lastError = null;
      lastErrorLabel = null;
    }
    markSaved();
    return result;
  } catch (err) {
    queueFailedOp(
      label,
      err,
      async () => {
        await fn();
        return true;
      },
      dedupeKey
    );
    return null;
  } finally {
    inFlightCount = Math.max(0, inFlightCount - 1);
    emitSyncState();
  }
}

export async function retryFailedSyncs(): Promise<{ succeeded: number; remaining: number }> {
  if (!IS_REMOTE_BACKEND || failedOps.length === 0) return { succeeded: 0, remaining: 0 };
  const snapshot = failedOps.splice(0, failedOps.length);
  let succeeded = 0;
  inFlightCount += 1;
  emitSyncState();
  try {
    for (const op of snapshot) {
      try {
        await op.retry();
        succeeded += 1;
      } catch (err) {
        queueFailedOp(op.label, err, op.retry, op.id);
      }
    }
    if (failedOps.length === 0) {
      lastError = null;
      lastErrorLabel = null;
      markSaved();
    }
  } finally {
    inFlightCount = Math.max(0, inFlightCount - 1);
    emitSyncState();
  }
  return { succeeded, remaining: failedOps.length };
}

// --- Remote Mutations ---

export const backendSync = {
  updateSettings: (partial: { theme?: ThemeMode; language?: 'en' | 'ta'; ai_consent_given?: boolean }) =>
    safeRun('settings', () => api.patch('/auth/settings/', partial), 'settings'),

  updateProfileAndPrefs: (data: Partial<OnboardingData>, markOnboarded = false) =>
    safeRun(
      'profile',
      async () => {
        const jobs: Promise<unknown>[] = [];
        if (markOnboarded || data.fullName !== undefined) {
          const meBody: Record<string, unknown> = {};
          if (markOnboarded) meBody.onboarding_completed = true;
          if (data.fullName !== undefined) meBody.full_name = data.fullName;
          jobs.push(api.patch('/auth/me/', meBody));
        }
        const profileBody: Record<string, unknown> = {};
        if (data.headline !== undefined) profileBody.headline = data.headline;
        if (data.education !== undefined) profileBody.education = data.education;
        if (data.experienceLevel !== undefined) profileBody.experience_level = data.experienceLevel;
        if (data.currentRole !== undefined) profileBody.current_role = data.currentRole;
        if (data.desiredRole !== undefined) profileBody.desired_role = data.desiredRole;
        if (data.technicalSkills !== undefined) profileBody.technical_skills = data.technicalSkills;
        if (data.softSkills !== undefined) profileBody.soft_skills = data.softSkills;
        if (data.preferredLocation !== undefined) profileBody.preferred_location = data.preferredLocation;
        if (data.careerGoals !== undefined) profileBody.career_goals = data.careerGoals;
        if (Object.keys(profileBody).length > 0) {
          jobs.push(api.patch('/auth/profile/', profileBody));
        }
        const prefsBody: Record<string, unknown> = {};
        if (data.preferredIndustry !== undefined) prefsBody.preferred_industry = data.preferredIndustry;
        if (data.learningAvailability !== undefined) prefsBody.learning_availability = data.learningAvailability;
        if (data.interviewConfidence !== undefined) prefsBody.interview_confidence = data.interviewConfidence;
        if (Object.keys(prefsBody).length > 0) {
          jobs.push(api.patch('/auth/preferences/', prefsBody));
        }
        await Promise.all(jobs);
      },
      'profile'
    ),

  deleteAccount: () => safeRun('delete-account', () => api.delete('/auth/me/')),

  createResume: (r: Resume): Promise<Resume | null> =>
    trackedCreate('create-resume', async () => {
      const res = await api.post<Record<string, unknown>>('/resumes/', resumeToPayload(r));
      return mapResumeFromBackend(res.data);
    }),

  updateResume: (r: Resume) => {
    if (!isUuid(r.id)) return;
    safeRun('resume-update', () => api.patch(`/resumes/${r.id}/`, resumeToPayload(r)), `resume:${r.id}`);
  },

  deleteResume: (id: string) => {
    if (!isUuid(id)) return;
    safeRun('resume-delete', () => api.delete(`/resumes/${id}/`));
  },

  saveResumeVersion: (resumeId: string, label: string, snapshot: unknown): Promise<ResumeVersion | null> => {
    if (!isUuid(resumeId)) return Promise.resolve(null);
    return trackedCreate('resume-version', async () => {
      const res = await api.post<Record<string, unknown>>(`/resumes/${resumeId}/versions/`, { label, snapshot });
      const snap = (res.data.snapshot || {}) as {
        personal: Resume['personal'];
        sections: Resume['sections'];
        style: Resume['style'];
      };
      return {
        id: String(res.data.id),
        label: String(res.data.label || label),
        createdAt: String(res.data.created_at || new Date().toISOString()),
        personal: snap.personal,
        sections: snap.sections,
        style: snap.style,
      };
    });
  },

  createATS: (rec: ATSAnalysisRecord): Promise<ATSAnalysisRecord | null> =>
    trackedCreate('ats-save', async () => {
      const res = await api.post<Record<string, unknown>>('/ats/', {
        resume: isUuid(rec.resumeId) ? rec.resumeId : null,
        source_name: rec.sourceName,
        job_title: rec.jobTitle,
        job_description: rec.jobDescription,
        overall_score: rec.overallScore,
        weights: rec.weights,
        categories: rec.categories,
        matched_keywords: rec.matchedKeywords,
        missing_keywords: rec.missingKeywords,
        critical_issues: rec.criticalIssues,
        recommendations: rec.improvementSuggestions,
        section_feedback: rec.sectionFeedback,
        job_comparisons: rec.jobComparisons,
        executive_summary: rec.executiveSummary,
        proposed_rewrite: rec.proposedRewrite,
        resume_snapshot: rec.resumeSnapshot,
      });
      return mapATSFromBackend(res.data);
    }),

  deleteATS: (id: string) => {
    if (!isUuid(id)) return;
    safeRun('ats-delete', () => api.delete(`/ats/${id}/`));
  },

  createInterview: (rec: InterviewSessionRecord): Promise<InterviewSessionRecord | null> =>
    trackedCreate('interview-save', async () => {
      const res = await api.post<Record<string, unknown>>('/interviews/', {
        mode: rec.config.mode,
        job_role: rec.config.jobRole,
        experience_level: rec.config.experienceLevel,
        difficulty: rec.config.difficulty,
        language: rec.config.language,
        duration_seconds: rec.durationSeconds,
        config: rec.config,
        transcript: rec.turns,
        report: rec.report,
      });
      return mapInterviewFromBackend(res.data);
    }),

  createApplication: (app: Omit<JobApplication, 'id'>): Promise<JobApplication | null> =>
    trackedCreate('application-create', async () => {
      const res = await api.post<Record<string, unknown>>('/applications/', applicationToPayload(app));
      return mapApplicationFromBackend(res.data);
    }),

  updateApplication: (id: string, partial: Partial<JobApplication>) => {
    if (!isUuid(id)) return;
    safeRun('application-update', () => api.patch(`/applications/${id}/`, applicationToPayload(partial)), `app:${id}`);
  },

  deleteApplication: (id: string) => {
    if (!isUuid(id)) return;
    safeRun('application-delete', () => api.delete(`/applications/${id}/`));
  },

  saveCoverLetter: (cl: CoverLetter): Promise<CoverLetter | null> => {
    const payload = {
      title: cl.title,
      company: cl.company,
      role: cl.role,
      applicant_name: cl.applicantName || '',
      relevant_experience: cl.relevantExperience || '',
      job_description: cl.jobDescription || '',
      tone: cl.tone,
      length: cl.length || 'Standard',
      content: cl.content,
      versions: cl.versions || [],
    };
    return trackedCreate(
      'cover-letter-save',
      async () => {
        const res = isUuid(cl.id)
          ? await api.patch<Record<string, unknown>>(`/cover-letters/${cl.id}/`, payload)
          : await api.post<Record<string, unknown>>('/cover-letters/', payload);
        return mapCoverLetterFromBackend(res.data);
      },
      isUuid(cl.id) ? `cl:${cl.id}` : undefined
    );
  },

  deleteCoverLetter: (id: string) => {
    if (!isUuid(id)) return;
    safeRun('cover-letter-delete', () => api.delete(`/cover-letters/${id}/`));
  },

  bulkReplaceRoadmap: (items: RoadmapMilestone[]): Promise<RoadmapMilestone[] | null> =>
    trackedCreate(
      'roadmap-replace',
      async () => {
        const res = await api.post<Array<Record<string, unknown>>>('/roadmap/bulk-replace/', {
          items: items.map((m) => ({
            title: m.title,
            phase: m.phase,
            duration_weeks: m.durationWeeks,
            description: m.description,
            deliverable: m.deliverable,
            due_date: toDateOnly(m.dueDate),
            completed: m.completed,
          })),
        });
        return res.data.map(mapRoadmapFromBackend);
      },
      'roadmap-bulk'
    ),

  createRoadmapMilestone: (m: Omit<RoadmapMilestone, 'id'>): Promise<RoadmapMilestone | null> =>
    trackedCreate('roadmap-create', async () => {
      const res = await api.post<Record<string, unknown>>('/roadmap/', {
        title: m.title,
        phase: m.phase,
        duration_weeks: m.durationWeeks,
        description: m.description,
        deliverable: m.deliverable,
        due_date: toDateOnly(m.dueDate),
        completed: m.completed,
      });
      return mapRoadmapFromBackend(res.data);
    }),

  updateRoadmapMilestone: (id: string, partial: Partial<RoadmapMilestone>) => {
    if (!isUuid(id)) return;
    const payload: Record<string, unknown> = {};
    if (partial.title !== undefined) payload.title = partial.title;
    if (partial.phase !== undefined) payload.phase = partial.phase;
    if (partial.durationWeeks !== undefined) payload.duration_weeks = partial.durationWeeks;
    if (partial.description !== undefined) payload.description = partial.description;
    if (partial.deliverable !== undefined) payload.deliverable = partial.deliverable;
    if (partial.dueDate !== undefined) payload.due_date = toDateOnly(partial.dueDate);
    if (partial.completed !== undefined) payload.completed = partial.completed;
    safeRun('roadmap-update', () => api.patch(`/roadmap/${id}/`, payload), `rm:${id}`);
  },

  deleteRoadmapMilestone: (id: string) => {
    if (!isUuid(id)) return;
    safeRun('roadmap-delete', () => api.delete(`/roadmap/${id}/`));
  },

  createSkillAttempt: (a: SkillAssessmentAttempt): Promise<SkillAssessmentAttempt | null> =>
    trackedCreate('assessment-save', async () => {
      const res = await api.post<Record<string, unknown>>('/assessments/', {
        track: a.track,
        difficulty: a.difficulty || 'Standard',
        score: a.score,
        total: a.total,
        weak_topics: a.weakTopics,
      });
      return mapAssessmentFromBackend(res.data);
    }),

  syncCodingProgress: (state: {
    solvedProblemIds: string[];
    bookmarkedProblemIds: string[];
    practiceStreak: number;
    lastPracticeDate: string;
  }) =>
    safeRun(
      'coding-progress',
      () =>
        api.patch('/coding-progress/me/', {
          solved_slugs: state.solvedProblemIds,
          bookmarked_slugs: state.bookmarkedProblemIds,
          practice_streak: state.practiceStreak,
          last_practice_date: state.lastPracticeDate,
        }),
      'coding-progress'
    ),

  createConversation: (conv: { mode: CopilotMode; title: string }): Promise<CopilotConversation | null> =>
    trackedCreate('conversation-create', async () => {
      const res = await api.post<Record<string, unknown>>('/ai/conversations/', conv);
      return mapConversationFromBackend(res.data);
    }),

  updateConversation: (id: string, partial: Partial<CopilotConversation>) => {
    if (!isUuid(id)) return;
    const payload: Record<string, unknown> = {};
    if (partial.title !== undefined) payload.title = partial.title;
    if (partial.mode !== undefined) payload.mode = partial.mode;
    if (partial.attachedResumeId !== undefined) {
      payload.attached_resume_id = isUuid(partial.attachedResumeId) ? partial.attachedResumeId : null;
    }
    if (partial.attachedInterviewId !== undefined) {
      payload.attached_interview_id = isUuid(partial.attachedInterviewId) ? partial.attachedInterviewId : null;
    }
    if (partial.attachedJobDescription !== undefined) {
      payload.attached_job_description = partial.attachedJobDescription || '';
    }
    safeRun('conversation-update', () => api.patch(`/ai/conversations/${id}/`, payload), `conv:${id}`);
  },

  deleteConversation: (id: string) => {
    if (!isUuid(id)) return;
    safeRun('conversation-delete', () => api.delete(`/ai/conversations/${id}/`));
  },

  addConversationMessage: (convId: string, role: 'user' | 'assistant', content: string) => {
    if (!isUuid(convId)) return;
    safeRun('conversation-message', () => api.post(`/ai/conversations/${convId}/messages/`, { role, content }));
  },

  updatePortfolio: (partial: Partial<PortfolioConfig>) => {
    const payload: Record<string, unknown> = {};
    if (partial.headline !== undefined) payload.headline = partial.headline;
    if (partial.bio !== undefined) payload.bio = partial.bio;
    if (partial.theme !== undefined) payload.theme = partial.theme;
    if (partial.showProjects !== undefined) payload.show_projects = partial.showProjects;
    if (partial.showExperience !== undefined) payload.show_experience = partial.showExperience;
    if (partial.showSkills !== undefined) payload.show_skills = partial.showSkills;
    if (partial.showEducation !== undefined) payload.show_education = partial.showEducation;
    if (partial.showCertifications !== undefined) payload.show_certifications = partial.showCertifications;
    if (partial.includeEmail !== undefined) payload.include_email = partial.includeEmail;
    if (partial.includePhone !== undefined) payload.include_phone = partial.includePhone;
    if (partial.includeLocation !== undefined) payload.include_location = partial.includeLocation;
    if (partial.publicEnabled !== undefined) payload.public_enabled = partial.publicEnabled;
    if (partial.seoTitle !== undefined) payload.seo_title = partial.seoTitle;
    if (partial.seoDescription !== undefined) payload.seo_description = partial.seoDescription;
    if (partial.featuredResumeId !== undefined) {
      payload.featured_resume_id = isUuid(partial.featuredResumeId) ? partial.featuredResumeId : null;
    }
    safeRun('portfolio', () => api.patch('/portfolios/me/', payload), 'portfolio');
  },

  addNotification: (title: string, detail: string) =>
    safeRun('notification', () => api.post('/notifications/', { title, detail, read: false })),

  markAllNotificationsRead: () =>
    safeRun('notifications-read', () => api.post('/notifications/mark-all-read/')),

  logActivity: (action: string, category: ActivityEntry['category']) =>
    safeRun('activity', () => api.post('/activity/', { action, category })),

  exportUserData: async (): Promise<unknown> => {
    const res = await api.get('/auth/export/');
    return res.data;
  },
};
