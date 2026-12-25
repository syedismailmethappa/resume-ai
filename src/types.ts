export type ThemeMode = 'dark' | 'light' | 'system';

export type ResumeTemplateId =
  | 'modern-professional'
  | 'classic-corporate'
  | 'minimalist'
  | 'ats-standard'
  | 'software-engineer'
  | 'full-stack-developer'
  | 'data-scientist'
  | 'ui-ux-designer'
  | 'creative-professional'
  | 'student'
  | 'fresher'
  | 'executive'
  | 'senior-manager'
  | 'academic'
  | 'elegant'
  | 'startup-professional'
  | 'technical-specialist'
  | 'business-analyst'
  | 'career-switcher'
  | 'international-professional';

export type SectionType =
  | 'summary'
  | 'experience'
  | 'education'
  | 'projects'
  | 'skills'
  | 'certifications'
  | 'achievements'
  | 'publications'
  | 'languages'
  | 'volunteer'
  | 'links'
  | 'custom';

export interface ResumeItem {
  id: string;
  title: string;
  subtitle?: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  url?: string;
  bullets: string[];
}

export interface ResumeSection {
  id: string;
  type: SectionType;
  label: string;
  visible: boolean;
  textContent?: string;
  items: ResumeItem[];
}

export interface ResumePersonalInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website?: string;
  linkedin?: string;
  github?: string;
}

export interface ResumeStyleSettings {
  templateId: ResumeTemplateId;
  fontFamily: 'Inter' | 'Plus Jakarta Sans' | 'Georgia' | 'JetBrains Mono';
  fontSize: 'sm' | 'md' | 'lg';
  lineSpacing: 'compact' | 'normal' | 'relaxed';
  margins: 'narrow' | 'normal' | 'wide';
  accentColor: string;
  pageSize: 'A4' | 'LETTER';
}

export interface ResumeVersion {
  id: string;
  label: string;
  createdAt: string;
  personal: ResumePersonalInfo;
  sections: ResumeSection[];
  style: ResumeStyleSettings;
}

export interface Resume {
  id: string;
  title: string;
  updatedAt: string;
  createdAt: string;
  personal: ResumePersonalInfo;
  sections: ResumeSection[];
  style: ResumeStyleSettings;
  versions: ResumeVersion[];
}

export interface ATSCategoryWeights {
  keywords: number;
  skills: number;
  experience: number;
  structure: number;
  readability: number;
  education: number;
}

export interface ATSCategoryScore {
  key: keyof ATSCategoryWeights;
  label: string;
  score: number;
  weight: number;
  details: string;
}

export interface ATSAnalysisRecord {
  id: string;
  createdAt: string;
  resumeId?: string;
  sourceName: string;
  jobTitle: string;
  jobDescription: string;
  overallScore: number;
  weights: ATSCategoryWeights;
  categories: ATSCategoryScore[];
  matchedKeywords: string[];
  missingKeywords: string[];
  criticalIssues: string[];
  improvementSuggestions: string[];
  sectionFeedback: Array<{ section: string; status: string; note: string }>;
  jobComparisons: Array<{ requirement: string; alignment: string; evidence: string }>;
  executiveSummary: string;
  proposedRewrite: string;
  resumeSnapshot: string;
}

export type InterviewMode =
  | 'HR Interview'
  | 'Technical Interview'
  | 'Behavioral Interview'
  | 'Situational Interview'
  | 'Managerial Interview'
  | 'Coding Interview'
  | 'Fresher Interview'
  | 'Experienced Professional'
  | 'Job-Description Based'
  | 'Resume Based';

export interface InterviewConfig {
  mode: InterviewMode;
  jobRole: string;
  experienceLevel: 'Student / Fresher' | 'Junior (0-2 yrs)' | 'Mid-Level (2-5 yrs)' | 'Senior (5+ yrs)' | 'Lead / Manager';
  difficulty: 'Foundational' | 'Standard' | 'Challenging';
  durationMinutes: number;
  questionCount: number;
  language: 'en' | 'ta';
  resumeContext: string;
  jobDescription: string;
  inputMode: 'text' | 'voice';
  realisticMode: boolean;
}

export interface InterviewTurn {
  question: string;
  competency: string;
  acknowledgment: string;
  hint?: string;
  answer: string;
  skipped: boolean;
  timestamp: string;
}

export interface InterviewReport {
  overallScore: number;
  technicalKnowledge: number;
  answerRelevance: number;
  communicationClarity: number;
  problemSolving: number;
  starAnalysis: string;
  strengths: string[];
  improvements: string[];
  questionFeedback: Array<{
    question: string;
    score: number;
    feedback: string;
    suggestedAnswer: string;
  }>;
  recommendedTopics: string[];
  nextPlan: string;
}

export interface InterviewSessionRecord {
  id: string;
  createdAt: string;
  config: InterviewConfig;
  turns: InterviewTurn[];
  report: InterviewReport;
  durationSeconds: number;
}

export type PipelineStage =
  | 'Interested'
  | 'Saved'
  | 'Applied'
  | 'Recruiter Screening'
  | 'Technical Assessment'
  | 'Interview'
  | 'Final Interview'
  | 'Offer'
  | 'Rejected'
  | 'Withdrawn';

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  workArrangement?: 'Remote' | 'Hybrid' | 'On-site';
  salary?: string;
  stage: PipelineStage;
  priority?: 'Low' | 'Medium' | 'High';
  appliedDate: string;
  interviewDate?: string;
  followUpDate?: string;
  recruiterName?: string;
  recruiterEmail?: string;
  url?: string;
  notes: string;
  resumeId?: string;
  coverLetterId?: string;
  jobDescription?: string;
  timeline?: Array<{ date: string; event: string }>;
}

export interface CoverLetterVersion {
  id: string;
  label: string;
  createdAt: string;
  content: string;
}

export interface CoverLetter {
  id: string;
  title: string;
  company: string;
  role: string;
  applicantName?: string;
  relevantExperience?: string;
  jobDescription?: string;
  length?: 'Short' | 'Standard' | 'Detailed';
  tone: 'Professional' | 'Concise' | 'Warm' | 'Technical';
  content: string;
  updatedAt: string;
  versions?: CoverLetterVersion[];
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  phase: 'Foundation' | 'Core Mastery' | 'Portfolio' | 'Interview Readiness';
  durationWeeks: number;
  description: string;
  deliverable: string;
  completed: boolean;
  dueDate?: string;
  topics?: string[];
  exercise?: string;
}

export interface SkillAssessmentAttempt {
  id: string;
  track: string;
  difficulty?: string;
  score: number;
  total: number;
  createdAt: string;
  weakTopics: string[];
}

export type CopilotMode =
  | 'Resume Coach'
  | 'Interview Coach'
  | 'Coding Mentor'
  | 'Career Advisor'
  | 'Salary Negotiation Coach'
  | 'Learning Mentor';

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface CopilotConversation {
  id: string;
  title: string;
  mode: CopilotMode;
  createdAt: string;
  updatedAt: string;
  attachedResumeId?: string;
  attachedInterviewId?: string;
  attachedJobDescription?: string;
  messages: CopilotMessage[];
}

export type PortfolioThemeId =
  | 'minimal-developer'
  | 'modern-professional'
  | 'dark-technology'
  | 'creative-designer'
  | 'corporate-executive'
  | 'student-portfolio';

export interface PortfolioConfig {
  headline: string;
  bio: string;
  theme: PortfolioThemeId;
  showProjects: boolean;
  showExperience: boolean;
  showSkills: boolean;
  showEducation: boolean;
  showCertifications: boolean;
  includeEmail: boolean;
  includePhone: boolean;
  includeLocation: boolean;
  publicEnabled: boolean;
  seoTitle: string;
  seoDescription: string;
  featuredResumeId?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  createdAt: string;
  read: boolean;
}

export interface ActivityEntry {
  id: string;
  action: string;
  category: 'Resume' | 'ATS' | 'Interview' | 'Pipeline' | 'Roadmap' | 'Coding' | 'Cover Letter' | 'Account';
  createdAt: string;
}

export interface OnboardingData {
  fullName: string;
  headline: string;
  education: string;
  experienceLevel: string;
  currentRole: string;
  desiredRole: string;
  technicalSkills: string[];
  softSkills: string[];
  preferredIndustry: string;
  careerGoals: string;
  preferredLocation: string;
  learningAvailability: string;
  interviewConfidence: number; // 1-5
}

export interface UserSession {
  id: string;
  device: string;
  createdAt: string;
  lastActive: string;
  current: boolean;
}

export interface UserAccount {
  id: string;
  email: string;
  passwordHash: string;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  createdAt: string;
  isDemo?: boolean;
  profile: OnboardingData;
  sessions: UserSession[];
}
