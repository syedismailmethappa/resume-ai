import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_TEXT = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function ensureApiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        'Gemini API key is not configured on the server. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
    return false;
  }
  return true;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(raw)) {
    return {
      status: 403,
      message: 'Unable to authenticate with Gemini API. Check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: raw || 'Unexpected server error during AI request.' };
}

function safeParseJson<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'careerpilot-ai', aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 1. Contextual Resume AI Writing Assistant
  app.post('/api/ai/resume-assist', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { action, content, context, jobDescription } = req.body as {
        action: string;
        content: string;
        context?: string;
        jobDescription?: string;
      };

      if (!action || (typeof content !== 'string' && !context)) {
        res.status(400).json({ error: 'Missing required action or content.' });
        return;
      }

      const actionInstructions: Record<string, string> = {
        improve: 'Improve clarity, precision, and sentence flow while keeping the exact meaning.',
        grammar: 'Fix grammar, spelling, and punctuation errors only. Preserve voice and facts.',
        professional: 'Rewrite in a crisp, formal, executive-ready professional tone.',
        shorten: 'Make this more concise and punchy without dropping important verified facts.',
        expand: 'Elaborate on how the described work is structured or delivered without inventing metrics or new tools.',
        summary: 'Draft a focused 2-3 sentence professional summary strictly based on the provided experience and skills.',
        bullets: 'Refine into sharp, scannable resume bullet points starting with strong action verbs.',
        action_verbs: 'Replace weak verbs (e.g., "worked on", "helped with") with strong, accurate action verbs.',
        achievements: 'Highlight the concrete outcomes and responsibilities already present in the text. Do NOT fabricate numbers or percentages.',
        tailor: 'Align phrasing and emphasis with relevant terminology from the target job description ONLY where it truthfully matches the user content.',
        paragraph_to_bullets: 'Convert the paragraph into 3-5 clear bullet points (one per line starting with "• ").',
      };

      const instruction = actionInstructions[action] || actionInstructions.improve;

      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'You are CareerPilot AI, a rigorous, truthful resume editor. ' +
          'CRITICAL RULES: Never invent qualifications, employers, degrees, certifications, skills, achievements, dates, or numerical results/percentages. ' +
          'Only restructure, clarify, and sharpen facts present in the user input. ' +
          'Return valid JSON matching the schema.',
        input: JSON.stringify({
          task: instruction,
          originalText: content || '',
          profileContext: context || '',
          targetJobDescription: jobDescription || '',
        }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              suggestion: { type: 'string', description: 'The revised resume text only.' },
              rationale: { type: 'string', description: 'One concise sentence explaining what improved.' },
              caution: { type: 'string', description: 'Optional note if user should add their own real metric, otherwise empty string.' },
            },
            required: ['suggestion', 'rationale'],
          },
        },
        store: false,
      });

      const parsed = safeParseJson(interaction.output_text, {
        suggestion: interaction.output_text?.trim() || content,
        rationale: 'Refined phrasing for clarity.',
        caution: '',
      });
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. PDF Text Extraction for ATS Uploads (enforces 5MB limit)
  app.post('/api/ai/extract-pdf', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { base64, mimeType, fileName } = req.body as {
        base64: string;
        mimeType?: string;
        fileName?: string;
      };
      if (!base64 || typeof base64 !== 'string') {
        res.status(400).json({ error: 'No PDF payload provided.' });
        return;
      }
      if (mimeType && mimeType !== 'application/pdf') {
        res.status(400).json({ error: 'Only application/pdf files are supported on this endpoint.' });
        return;
      }
      const approxBytes = Math.ceil((base64.length * 3) / 4);
      if (approxBytes > 5 * 1024 * 1024) {
        res.status(413).json({ error: 'Uploaded PDF exceeds the 5 MB size limit.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'Extract all readable plain text from this resume PDF verbatim. Preserve section headings and bullet points using newlines. Do not summarize, comment, or invent text.',
        input: [
          { type: 'document', mime_type: 'application/pdf', data: base64 },
          { type: 'text', text: `Extract complete text from ${fileName || 'resume.pdf'}.` },
        ],
        store: false,
      });

      res.json({ text: interaction.output_text?.trim() || '' });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. ATS Intelligence Deep Analysis
  app.post('/api/ai/ats-analyze', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { resumeText, jobTitle, jobDescription, deterministicSummary } = req.body as {
        resumeText: string;
        jobTitle: string;
        jobDescription: string;
        deterministicSummary: unknown;
      };
      if (!resumeText?.trim()) {
        res.status(400).json({ error: 'Resume text is required.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'You are an objective resume/ATS reviewer. Provide practical, honest guidance grounded strictly in the resume and job description. ' +
          'Never fabricate experience or advise candidates to list skills they do not possess. ' +
          'Return structured JSON matching the schema.',
        input: JSON.stringify({
          jobTitle: jobTitle || 'Target Role',
          jobDescription: jobDescription || '',
          deterministicChecks: deterministicSummary,
          resumeText: resumeText.slice(0, 14000),
        }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              executiveSummary: { type: 'string' },
              criticalIssues: { type: 'array', items: { type: 'string' } },
              improvementSuggestions: { type: 'array', items: { type: 'string' } },
              sectionFeedback: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    section: { type: 'string' },
                    status: { type: 'string' },
                    note: { type: 'string' },
                  },
                  required: ['section', 'status', 'note'],
                },
              },
              jobComparisons: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    requirement: { type: 'string' },
                    alignment: { type: 'string' },
                    evidence: { type: 'string' },
                  },
                  required: ['requirement', 'alignment', 'evidence'],
                },
              },
              proposedRewrite: { type: 'string', description: 'Improved professional summary / wording without inventing facts.' },
            },
            required: [
              'executiveSummary',
              'criticalIssues',
              'improvementSuggestions',
              'sectionFeedback',
              'jobComparisons',
              'proposedRewrite',
            ],
          },
        },
        store: false,
      });

      const parsed = safeParseJson(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Received malformed structured analysis from Gemini.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Adaptive AI Interviewer Next Question
  app.post('/api/ai/interview/next', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { config, history, questionIndex } = req.body as {
        config: {
          mode: string;
          jobRole: string;
          experienceLevel: string;
          difficulty: string;
          questionCount: number;
          language: string;
          resumeContext?: string;
          jobDescription?: string;
          realisticMode?: boolean;
        };
        history: Array<{ question: string; answer: string }>;
        questionIndex: number;
      };

      if (!config?.jobRole) {
        res.status(400).json({ error: 'Interview role configuration is required.' });
        return;
      }

      const langNote =
        config.language === 'ta'
          ? 'Respond strictly in natural, professional Tamil (தமிழ்) while keeping standard technical terms readable.'
          : 'Respond strictly in clear, professional English.';

      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          `You are an adaptive mock interviewer conducting a ${config.mode} interview for a ${config.experienceLevel} ${config.jobRole} role at ${config.difficulty} difficulty. ` +
          `${langNote} Ask ONE focused question at a time. Do not repeat prior questions. ` +
          'Analyze the previous answer (if any) and ask a relevant follow-up or next core competency question. ' +
          'Do NOT infer emotions, honesty, personality, or hiring suitability. ' +
          'If realisticMode is false, include a brief practice hint; otherwise leave hint empty.',
        input: JSON.stringify({
          questionNumber: questionIndex + 1,
          totalQuestions: config.questionCount,
          realisticMode: Boolean(config.realisticMode),
          resumeContext: (config.resumeContext || '').slice(0, 4000),
          jobDescription: (config.jobDescription || '').slice(0, 4000),
          previousTurns: history || [],
        }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              acknowledgment: { type: 'string', description: 'Brief neutral transition based on the previous answer (empty on Q1).' },
              question: { type: 'string', description: 'Exactly one interview question.' },
              competency: { type: 'string', description: 'The skill or competency being tested.' },
              hint: { type: 'string', description: 'Short coaching hint if realisticMode is false, else empty string.' },
              followUpReason: { type: 'string', description: 'Why this question was chosen next.' },
            },
            required: ['acknowledgment', 'question', 'competency', 'hint'],
          },
        },
        store: false,
      });

      const parsed = safeParseJson(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Unable to parse interviewer response.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Interview Evaluation Report
  app.post('/api/ai/interview/report', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { config, history } = req.body as {
        config: {
          mode: string;
          jobRole: string;
          experienceLevel: string;
          difficulty: string;
          language: string;
        };
        history: Array<{ question: string; competency?: string; answer: string }>;
      };

      const langNote =
        config?.language === 'ta'
          ? 'Write feedback in Tamil (தமிழ்) with clear technical terms.'
          : 'Write feedback in clear English.';

      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          `You are evaluating a practice mock interview transcript. ${langNote} ` +
          'Score ONLY transcript content (technical accuracy, relevance, structure/clarity, problem solving). ' +
          'Do NOT infer emotions, honesty, personality, facial appearance, voice traits, or hiring suitability. ' +
          'Empty or skipped answers should receive low scores and constructive guidance. Return valid JSON matching schema.',
        input: JSON.stringify({ config, transcript: history || [] }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              overallScore: { type: 'integer' },
              technicalKnowledge: { type: 'integer' },
              answerRelevance: { type: 'integer' },
              communicationClarity: { type: 'integer' },
              problemSolving: { type: 'integer' },
              starAnalysis: { type: 'string' },
              strengths: { type: 'array', items: { type: 'string' } },
              improvements: { type: 'array', items: { type: 'string' } },
              questionFeedback: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    score: { type: 'integer' },
                    feedback: { type: 'string' },
                    suggestedAnswer: { type: 'string' },
                  },
                  required: ['question', 'score', 'feedback', 'suggestedAnswer'],
                },
              },
              recommendedTopics: { type: 'array', items: { type: 'string' } },
              nextPlan: { type: 'string' },
            },
            required: [
              'overallScore',
              'technicalKnowledge',
              'answerRelevance',
              'communicationClarity',
              'problemSolving',
              'starAnalysis',
              'strengths',
              'improvements',
              'questionFeedback',
              'recommendedTopics',
              'nextPlan',
            ],
          },
        },
        store: false,
      });

      const parsed = safeParseJson(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Unable to parse interview evaluation report.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. Career Copilot Chat
  app.post('/api/ai/copilot', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { messages, userContext } = req.body as {
        messages: Array<{ role: 'user' | 'assistant'; content: string }>;
        userContext?: unknown;
      };
      const transcript = (messages || [])
        .slice(-12)
        .map((m) => `${m.role === 'user' ? 'User' : 'CareerPilot AI'}: ${m.content}`)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'You are CareerPilot AI Copilot, an insightful, practical career coach and technical mentor. ' +
          'Ground advice in the provided user context when available. Be direct, actionable, and concise. ' +
          'Never invent user achievements or guarantee job placement.',
        input: `User Context:\n${JSON.stringify(userContext || {}).slice(0, 4000)}\n\nConversation:\n${transcript}\n\nRespond to the latest user message.`,
        store: false,
      });

      res.json({ reply: interaction.output_text?.trim() || 'I could not generate a response. Please try again.' });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 7. Tailored Cover Letter Generator
  app.post('/api/ai/cover-letter', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { company, role, tone, resumeSummary, jobDescription } = req.body as {
        company: string;
        role: string;
        tone: string;
        resumeSummary: string;
        jobDescription: string;
      };
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'Write a crisp, authentic, non-generic cover letter strictly grounded in the candidate resume facts. ' +
          'Do NOT invent employers, degrees, metrics, or skills. Keep under 350 words with clean paragraph breaks.',
        input: JSON.stringify({ company, role, tone: tone || 'professional', resumeSummary, jobDescription }),
        store: false,
      });
      res.json({ content: interaction.output_text?.trim() || '' });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 8. Personalized Career Roadmap Generator
  app.post('/api/ai/roadmap', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { currentRole, desiredRole, skills, weeklyHours } = req.body as {
        currentRole: string;
        desiredRole: string;
        skills: string[];
        weeklyHours: string;
      };
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'Create a realistic 6-milestone career progression roadmap divided into phases (Foundation, Core Mastery, Portfolio, Interview Readiness). Return strict JSON.',
        input: JSON.stringify({ currentRole, desiredRole, skills, weeklyHours }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              milestones: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    phase: { type: 'string' },
                    durationWeeks: { type: 'integer' },
                    description: { type: 'string' },
                    deliverable: { type: 'string' },
                  },
                  required: ['title', 'phase', 'durationWeeks', 'description', 'deliverable'],
                },
              },
            },
            required: ['milestones'],
          },
        },
        store: false,
      });
      const parsed = safeParseJson(interaction.output_text, { milestones: [] });
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 9. Coding Arena AI Review
  app.post('/api/ai/code-review', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { problemTitle, problemPrompt, language, code } = req.body as {
        problemTitle: string;
        problemPrompt: string;
        language: string;
        code: string;
      };
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'You are a senior software engineer reviewing interview code. Evaluate correctness, time complexity, space complexity, edge cases, and clean code style. Return JSON.',
        input: JSON.stringify({ problemTitle, problemPrompt, language, code }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              verdict: { type: 'string' },
              timeComplexity: { type: 'string' },
              spaceComplexity: { type: 'string' },
              strengths: { type: 'array', items: { type: 'string' } },
              issues: { type: 'array', items: { type: 'string' } },
              improvedHint: { type: 'string' },
            },
            required: ['verdict', 'timeComplexity', 'spaceComplexity', 'strengths', 'issues', 'improvedHint'],
          },
        },
        store: false,
      });
      const parsed = safeParseJson(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Malformed AI code review response.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 10. Coding Arena Hint / Solution Explanation
  app.post('/api/ai/coding-explain', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { mode, problemTitle, problemPrompt, language, code } = req.body as {
        mode: 'hint' | 'explanation';
        problemTitle: string;
        problemPrompt: string;
        language: string;
        code?: string;
      };
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          mode === 'hint'
            ? 'Provide one concise, actionable hint for solving this interview coding problem without revealing the full code solution.'
            : 'Explain the optimal approach, step-by-step reasoning, time complexity, space complexity, and key edge cases clearly.',
        input: JSON.stringify({ problemTitle, problemPrompt, language, currentCode: code || '' }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              explanation: { type: 'string' },
              timeComplexity: { type: 'string' },
              spaceComplexity: { type: 'string' },
            },
            required: ['explanation'],
          },
        },
        store: false,
      });
      res.json(safeParseJson(interaction.output_text, { explanation: interaction.output_text || '' }));
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 11. AI-Assisted Skill Assessment Generator
  app.post('/api/ai/assessment-generate', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { topic, difficulty, questionType, count } = req.body as {
        topic: string;
        difficulty: string;
        questionType: string;
        count?: number;
      };
      const n = Math.min(6, Math.max(3, Number(count) || 4));
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'Generate accurate, non-ambiguous technical assessment questions with 4 options, exact correctIndex (0-3), and concise educational explanation. Return valid JSON.',
        input: JSON.stringify({ topic, difficulty, questionType, count: n }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    topic: { type: 'string' },
                    prompt: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                  },
                  required: ['topic', 'prompt', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
        },
        store: false,
      });
      const parsed = safeParseJson<{ questions: unknown[] }>(interaction.output_text, { questions: [] });
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 12. Cover Letter Refine Actions
  app.post('/api/ai/cover-letter-action', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { action, content, tone, role, company } = req.body as {
        action: string;
        content: string;
        tone?: string;
        role?: string;
        company?: string;
      };
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'Revise the cover letter per the requested action. NEVER fabricate employer facts, applicant employers, degrees, metrics, or skills. Return plain text only.',
        input: JSON.stringify({ action, tone, role, company, content }),
        store: false,
      });
      res.json({ content: interaction.output_text?.trim() || content });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 13. Prepare for This Job AI Workflow
  app.post('/api/ai/prepare-job', async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    try {
      const { company, role, jobDescription, resumeText } = req.body as {
        company: string;
        role: string;
        jobDescription: string;
        resumeText: string;
      };
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'You are CareerPilot AI preparing a candidate for a specific job application. Analyze the job description strictly against the provided resume. Never invent qualifications, skills, or metrics. Return strict JSON.',
        input: JSON.stringify({ company, role, jobDescription: (jobDescription || '').slice(0, 6000), resumeText: (resumeText || '').slice(0, 6000) }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              missingSkills: { type: 'array', items: { type: 'string' } },
              resumeImprovements: { type: 'array', items: { type: 'string' } },
              coverLetterDraft: { type: 'string' },
              interviewQuestions: { type: 'array', items: { type: 'string' } },
              prepChecklist: { type: 'array', items: { type: 'string' } },
            },
            required: ['summary', 'missingSkills', 'resumeImprovements', 'coverLetterDraft', 'interviewQuestions', 'prepChecklist'],
          },
        },
        store: false,
      });
      const parsed = safeParseJson(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Unable to parse preparation package.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Serve frontend
  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.resolve(__dirname, 'dist/index.html'));
  if (process.env.NODE_ENV === 'production' && isProd) {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist/index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerPilot AI running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start CareerPilot AI server:', err);
  process.exit(1);
});
