import type { ATSCategoryScore, ATSCategoryWeights, Resume } from '@/src/types';

export const DEFAULT_ATS_WEIGHTS: ATSCategoryWeights = {
  keywords: 30,
  skills: 20,
  experience: 20,
  structure: 15,
  readability: 10,
  education: 5,
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your', 'our', 'are', 'you',
  'not', 'but', 'all', 'can', 'has', 'more', 'who', 'what', 'when', 'where', 'how', 'into', 'about',
  'over', 'such', 'their', 'they', 'them', 'been', 'also', 'than', 'then', 'well', 'work', 'working',
  'team', 'teams', 'role', 'position', 'company', 'looking', 'candidate', 'strong', 'ability', 'good',
  'great', 'using', 'used', 'make', 'must', 'should', 'would', 'could', 'plus', 'preferred', 'required',
  'years', 'year', 'experience', 'skills', 'knowledge', 'understanding', 'including', 'across', 'within',
  'through', 'build', 'building', 'help', 'ensure', 'support', 'join', 'based', 'able', 'other', 'both',
]);

const KNOWN_SKILLS = [
  'react', 'typescript', 'javascript', 'python', 'django', 'node', 'nodejs', 'express', 'postgresql',
  'postgres', 'mysql', 'sql', 'sqlite', 'mongodb', 'redis', 'graphql', 'rest', 'api', 'apis', 'docker',
  'kubernetes', 'aws', 'gcp', 'azure', 'git', 'github', 'ci/cd', 'cicd', 'terraform', 'linux', 'tailwind',
  'tailwindcss', 'css', 'html', 'next.js', 'nextjs', 'vite', 'vue', 'angular', 'java', 'spring', 'go',
  'golang', 'rust', 'c++', 'c#', 'pandas', 'numpy', 'pytorch', 'tensorflow', 'scikit-learn', 'machine learning',
  'nlp', 'llm', 'gemini', 'openai', 'data analysis', 'tableau', 'power bi', 'figma', 'ux', 'ui',
  'testing', 'jest', 'pytest', 'cypress', 'playwright', 'agile', 'scrum', 'jira', 'microservices',
  'system design', 'security', 'jwt', 'oauth', 'accessibility', 'wcag', 'seo', 'analytics', 'excel',
  'communication', 'leadership', 'collaboration', 'mentoring', 'stakeholder', 'problem solving',
  'project management', 'product management',
];

const ACTION_VERBS = [
  'built', 'designed', 'engineered', 'implemented', 'led', 'launched', 'optimized', 'reduced',
  'increased', 'automated', 'architected', 'developed', 'delivered', 'migrated', 'created',
  'improved', 'streamlined', 'deployed', 'mentored', 'analyzed', 'coordinated', 'spearheaded',
  'integrated', 'refactored', 'scaled', 'managed', 'established', 'resolved', 'validated', 'shipped',
];

export function resumeToPlainText(resume: Resume): string {
  const lines: string[] = [];
  const p = resume.personal;
  lines.push(p.fullName);
  if (p.headline) lines.push(p.headline);
  lines.push([p.email, p.phone, p.location, p.linkedin, p.github, p.website].filter(Boolean).join(' | '));
  lines.push('');

  for (const sec of resume.sections) {
    if (!sec.visible) continue;
    lines.push(sec.label.toUpperCase());
    if (sec.textContent?.trim()) {
      lines.push(sec.textContent.trim());
    }
    for (const item of sec.items) {
      const header = [item.title, item.subtitle, item.location, [item.startDate, item.endDate].filter(Boolean).join(' - ')]
        .filter(Boolean)
        .join(' | ');
      if (header) lines.push(header);
      for (const b of item.bullets) {
        if (b.trim()) lines.push(`• ${b.trim()}`);
      }
      if (item.url) lines.push(item.url);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9+.#/-]{1,}/g) || []).filter(
    (t) => t.length >= 2 && !STOP_WORDS.has(t) && !/^\d+$/.test(t)
  );
}

export function extractTargetKeywords(jobTitle: string, jobDescription: string): string[] {
  const combined = `${jobTitle} ${jobDescription}`.toLowerCase();
  const foundSkills = KNOWN_SKILLS.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(combined);
  });

  const freq = new Map<string, number>();
  for (const tok of tokenize(combined)) {
    freq.set(tok, (freq.get(tok) || 0) + 1);
  }
  const topTerms = Array.from(freq.entries())
    .filter(([tok, count]) => count >= 2 || tok.length >= 5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([tok]) => tok);

  const merged: string[] = [];
  for (const k of [...foundSkills, ...topTerms]) {
    const norm = k.toLowerCase();
    if (!merged.some((m) => m.toLowerCase() === norm)) {
      merged.push(k);
    }
  }
  return merged.slice(0, 28);
}

export interface DeterministicATSResult {
  overallScore: number;
  normalizedWeights: ATSCategoryWeights;
  categories: ATSCategoryScore[];
  matchedKeywords: string[];
  missingKeywords: string[];
  localIssues: string[];
}

export function runDeterministicATS(
  resumeText: string,
  jobTitle: string,
  jobDescription: string,
  rawWeights: ATSCategoryWeights = DEFAULT_ATS_WEIGHTS
): DeterministicATSResult {
  const lower = resumeText.toLowerCase();
  const totalW =
    Object.values(rawWeights).reduce((acc, v) => acc + Math.max(0, v), 0) || 100;
  const normalizedWeights: ATSCategoryWeights = {
    keywords: Math.round((Math.max(0, rawWeights.keywords) / totalW) * 100),
    skills: Math.round((Math.max(0, rawWeights.skills) / totalW) * 100),
    experience: Math.round((Math.max(0, rawWeights.experience) / totalW) * 100),
    structure: Math.round((Math.max(0, rawWeights.structure) / totalW) * 100),
    readability: Math.round((Math.max(0, rawWeights.readability) / totalW) * 100),
    education: Math.round((Math.max(0, rawWeights.education) / totalW) * 100),
  };

  // Keywords
  const targetKeywords = extractTargetKeywords(jobTitle, jobDescription);
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  for (const kw of targetKeywords) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }
  const keywordScore =
    targetKeywords.length > 0
      ? Math.min(100, Math.round((matchedKeywords.length / targetKeywords.length) * 100))
      : Math.min(82, Math.max(35, Math.round(resumeText.split(/\s+/).length / 6)));

  // Skills alignment
  const jdSkills = KNOWN_SKILLS.filter((s) =>
    new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(
      `${jobTitle} ${jobDescription}`.toLowerCase()
    )
  );
  const matchedSkills = jdSkills.filter((s) =>
    new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower)
  );
  const resumeSkillsCount = KNOWN_SKILLS.filter((s) =>
    new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower)
  ).length;
  const skillsScore =
    jdSkills.length > 0
      ? Math.min(100, Math.round((matchedSkills.length / jdSkills.length) * 100))
      : Math.min(95, resumeSkillsCount * 11);

  // Experience relevance
  const hasExpSection = /\b(experience|employment|work history|internships?)\b/i.test(lower);
  const dateMatches = resumeText.match(/\b(19|20)\d{2}\b/g)?.length || 0;
  const verbHits = ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, 'i').test(lower)).length;
  const metricHits = (resumeText.match(/\b\d+(\.\d+)?(%|\+|x|k|m|ms|hrs?|hours?|users?|clients?)\b/gi) || []).length;
  let experienceScore = 0;
  if (hasExpSection) experienceScore += 35;
  experienceScore += Math.min(20, dateMatches * 5);
  experienceScore += Math.min(30, verbHits * 5);
  experienceScore += Math.min(15, metricHits * 5);
  experienceScore = Math.min(100, experienceScore);

  // Structure & completeness
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(resumeText);
  const hasPhone = /(\+?\d[\d\s().-]{7,}\d)/.test(resumeText);
  const hasSummary = /\b(summary|profile|objective|about)\b/i.test(lower);
  const hasSkillsSec = /\b(skills|technologies|technical stack|competencies)\b/i.test(lower);
  const hasProjects = /\b(projects?|portfolio)\b/i.test(lower);
  const hasEdu = /\b(education|university|college|bachelor|master|b\.?tech|b\.?s\.?|m\.?s\.?|degree|diploma)\b/i.test(lower);
  const hasBullets = /[•\-*]\s+\w+/.test(resumeText);
  let structureScore = 0;
  if (hasEmail) structureScore += 20;
  if (hasPhone) structureScore += 15;
  if (hasSummary) structureScore += 15;
  if (hasExpSection) structureScore += 15;
  if (hasSkillsSec) structureScore += 15;
  if (hasEdu) structureScore += 10;
  if (hasProjects || hasBullets) structureScore += 10;

  // Readability
  const words = resumeText.trim().split(/\s+/).filter(Boolean).length;
  const lines = resumeText.split('\n').filter((l) => l.trim().length > 0);
  const avgLineWords = lines.length ? words / lines.length : 0;
  let readabilityScore = 50;
  if (words >= 200 && words <= 950) readabilityScore += 25;
  else if (words >= 120 && words <= 1200) readabilityScore += 12;
  if (avgLineWords > 0 && avgLineWords <= 20) readabilityScore += 15;
  if (hasBullets) readabilityScore += 10;
  readabilityScore = Math.min(100, readabilityScore);

  // Education
  const requiresDegree = /\b(bachelor|master|degree|phd|b\.?s\.?|m\.?s\.?)\b/i.test(jobDescription);
  let educationScore = hasEdu ? 92 : requiresDegree ? 30 : 60;
  if (hasEdu && /\b(gpa|cgpa|honors|distinction|first class|coursework)\b/i.test(lower)) {
    educationScore = 100;
  }

  const categories: ATSCategoryScore[] = [
    {
      key: 'keywords',
      label: 'Keyword Coverage',
      score: keywordScore,
      weight: normalizedWeights.keywords,
      details:
        targetKeywords.length > 0
          ? `${matchedKeywords.length} of ${targetKeywords.length} extracted job keywords detected.`
          : 'Add a job description for precise keyword matching.',
    },
    {
      key: 'skills',
      label: 'Skills Alignment',
      score: skillsScore,
      weight: normalizedWeights.skills,
      details:
        jdSkills.length > 0
          ? `${matchedSkills.length} of ${jdSkills.length} recognized technical/domain skills aligned.`
          : `${resumeSkillsCount} recognized skills identified in the resume.`,
    },
    {
      key: 'experience',
      label: 'Experience Relevance',
      score: experienceScore,
      weight: normalizedWeights.experience,
      details: `${verbHits} strong action verbs and ${metricHits} quantified outcomes detected.`,
    },
    {
      key: 'structure',
      label: 'Section Structure',
      score: structureScore,
      weight: normalizedWeights.structure,
      details: [
        hasEmail ? 'email ok' : 'missing email',
        hasPhone ? 'phone ok' : 'missing phone',
        hasSummary ? 'summary ok' : 'missing summary',
        hasSkillsSec ? 'skills ok' : 'missing skills header',
      ].join(' · '),
    },
    {
      key: 'readability',
      label: 'Readability',
      score: readabilityScore,
      weight: normalizedWeights.readability,
      details: `${words} words across ${lines.length} non-empty lines.`,
    },
    {
      key: 'education',
      label: 'Education Match',
      score: educationScore,
      weight: normalizedWeights.education,
      details: hasEdu ? 'Education section detected.' : 'No explicit education section detected.',
    },
  ];

  const overallScore = Math.round(
    categories.reduce((acc, c) => acc + c.score * c.weight, 0) /
      Math.max(1, categories.reduce((acc, c) => acc + c.weight, 0))
  );

  const localIssues: string[] = [];
  if (!hasEmail) localIssues.push('No email address detected in the resume header.');
  if (!hasPhone) localIssues.push('No phone number detected in contact details.');
  if (!hasSummary) localIssues.push('Add a concise Professional Summary section near the top.');
  if (!hasExpSection) localIssues.push('Missing a clearly labeled Experience or Internships section.');
  if (!hasSkillsSec) localIssues.push('Missing a dedicated Skills section for parser indexing.');
  if (!hasEdu) localIssues.push('No Education section found.');
  if (words < 180) localIssues.push('Resume appears short (under 180 words); expand verified project or role details.');
  if (words > 1100) localIssues.push('Resume exceeds ~1,100 words; consider tightening to improve scannability.');
  if (verbHits < 3) localIssues.push('Few strong action verbs found; begin bullets with concrete verbs like Built, Designed, or Reduced.');
  if (metricHits === 0) localIssues.push('No quantified figures found; add real numbers or scopes where truthful.');

  return {
    overallScore,
    normalizedWeights,
    categories,
    matchedKeywords,
    missingKeywords,
    localIssues,
  };
}
