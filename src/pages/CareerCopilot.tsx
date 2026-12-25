import { useRef, useState } from 'react';
import { Copy, MessageSquarePlus, Paperclip, Pencil, Send, Trash2 } from 'lucide-react';
import { Button, Input, Select, Surface, Textarea, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import { resumeToPlainText } from '@/src/lib/atsEngine';
import { api, getApiErrorMessage } from '@/src/lib/api';
import { formatRelativeTime } from '@/src/lib/utils';
import type { CopilotMode } from '@/src/types';

const MODES: CopilotMode[] = [
  'Resume Coach',
  'Interview Coach',
  'Coding Mentor',
  'Career Advisor',
  'Salary Negotiation Coach',
  'Learning Mentor',
];

const MODE_PROMPTS: Record<CopilotMode, string[]> = {
  'Resume Coach': [
    'Audit my attached resume summary for clarity and measurable impact.',
    'Rewrite my weakest project bullet points using strong action verbs.',
  ],
  'Interview Coach': [
    'How should I structure a STAR story for a production incident I resolved?',
    'Give me a 2-week technical interview prep schedule.',
  ],
  'Coding Mentor': [
    'Walk me through recognizing when to use sliding window vs prefix sum.',
    'Compare composite B-tree index ordering trade-offs in PostgreSQL.',
  ],
  'Career Advisor': [
    'Suggest 3 focused improvements for my current job search strategy.',
    'Compare my current skills with typical expectations for my target role.',
  ],
  'Salary Negotiation Coach': [
    'Draft a polite, grounded response asking about the compensation band.',
    'How should I evaluate base salary versus equity and bonus trade-offs?',
  ],
  'Learning Mentor': [
    'Break down a practical 4-week study plan for system design fundamentals.',
    'What hands-on project demonstrates REST API and SQL optimization best?',
  ],
};

// Safe markdown/code block renderer using React elements only (no dangerouslySetInnerHTML)
function FormattedMessage({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2.5 text-sm leading-relaxed">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
          return (
            <pre
              key={idx}
              className="p-3 rounded-lg bg-[#060B17] text-[#E2E8F0] border border-[#1E2D4A] text-xs font-mono-code overflow-x-auto"
            >
              <code>{inner}</code>
            </pre>
          );
        }
        return (
          <div key={idx} className="whitespace-pre-line">
            {part.trim()}
          </div>
        );
      })}
    </div>
  );
}

export function CareerCopilot() {
  const {
    conversations,
    activeConversationId,
    createConversation,
    setActiveConversation,
    renameConversation,
    deleteConversation,
    updateConversationMeta,
    addMessageToConversation,
    accounts,
    currentUserId,
    resumes,
    interviewHistory,
    applications,
    roadmap,
    incrementAIUsage,
  } = useAppStore();
  const { toast } = useToast();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [showContext, setShowContext] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const user = accounts.find((a) => a.id === currentUserId);
  const activeConv =
    conversations.find((c) => c.id === activeConversationId) || conversations[0] || null;
  const activeMode: CopilotMode = activeConv?.mode || 'Career Advisor';
  const messages = activeConv?.messages || [];

  const ensureConv = (): string => {
    if (activeConv) return activeConv.id;
    return createConversation(activeMode, 'New conversation');
  };

  const sendMessage = async (text?: string) => {
    const prompt = (text ?? input).trim();
    if (!prompt || loading) return;
    const convId = ensureConv();
    setInput('');
    addMessageToConversation(convId, 'user', prompt);
    setLoading(true);
    try {
      const current = useAppStore.getState().conversations.find((c) => c.id === convId);
      const attachedResume = current?.attachedResumeId
        ? resumes.find((r) => r.id === current.attachedResumeId)
        : null;
      const attachedInterview = current?.attachedInterviewId
        ? interviewHistory.find((i) => i.id === current.attachedInterviewId)
        : null;

      const history = (current?.messages || []).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const { data } = await api.post('/ai/copilot/', {
        messages: history,
        userContext: {
          mode: current?.mode || activeMode,
          desiredRole: user?.profile.desiredRole,
          currentRole: user?.profile.currentRole,
          skills: user?.profile.technicalSkills,
          activeApplications: applications.slice(0, 8).map((a) => ({
            company: a.company,
            role: a.role,
            stage: a.stage,
          })),
          roadmapProgress: `${roadmap.filter((m) => m.completed).length}/${roadmap.length}`,
          attachedResume: attachedResume ? resumeToPlainText(attachedResume).slice(0, 2200) : undefined,
          attachedInterviewSummary: attachedInterview
            ? `${attachedInterview.config.mode} (${attachedInterview.config.jobRole}): score ${attachedInterview.report.overallScore}/100, improvements: ${attachedInterview.report.improvements.join('; ')}`
            : undefined,
          attachedJobDescription: current?.attachedJobDescription?.slice(0, 2000) || undefined,
        },
      });
      addMessageToConversation(convId, 'assistant', data.reply);
      incrementAIUsage();
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const copyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied response', 'success');
    } catch {
      toast('Could not access clipboard.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid lg:grid-cols-12 gap-5 h-[calc(100vh-3.5rem)]">
      {/* Conversations Sidebar */}
      <Surface className="lg:col-span-3 p-4 flex flex-col gap-3 min-h-0">
        <Button
          size="sm"
          onClick={() => createConversation(activeMode, `${activeMode} Session`)}
          className="w-full justify-center"
        >
          <MessageSquarePlus className="w-4 h-4" />
          New Chat
        </Button>

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {conversations.length === 0 ? (
            <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] p-2">Start a chat to keep saved threads by coaching mode.</p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => setActiveConversation(conv.id)}
                className={`p-2.5 rounded-lg cursor-pointer text-xs group transition-colors ${
                  activeConv?.id === conv.id
                    ? 'bg-[#06B6D4]/12 text-[#0369A1] dark:text-[#F1F5F9]'
                    : 'hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036]'
                }`}
              >
                {renamingId === conv.id ? (
                  <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                    <Input
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && renameDraft.trim()) {
                          renameConversation(conv.id, renameDraft.trim());
                          setRenamingId(null);
                        }
                      }}
                      className="h-7 text-xs"
                      autoFocus
                    />
                    <Button
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => {
                        if (renameDraft.trim()) renameConversation(conv.id, renameDraft.trim());
                        setRenamingId(null);
                      }}
                    >
                      Save
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{conv.title}</div>
                      <div className="text-[10px] text-[#475569] dark:text-[#22D3EE] mt-0.5 truncate">
                        {conv.mode} · {formatRelativeTime(conv.updatedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenamingId(conv.id);
                          setRenameDraft(conv.title);
                        }}
                        aria-label="Rename chat"
                        className="hover:text-[#0284C7] cursor-pointer p-0.5"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteConversation(conv.id);
                        }}
                        aria-label="Delete chat"
                        className="hover:text-red-500 cursor-pointer p-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Surface>

      {/* Main Chat Pane */}
      <div className="lg:col-span-9 flex flex-col gap-3 min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Career Copilot</h1>
            <p className="text-xs text-[#52637A] dark:text-[#CBD5E1]">
              6 specialized coaching modes with explicit resume, interview, and JD context attachment.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={activeMode}
              onChange={(e) => {
                const mode = e.target.value as CopilotMode;
                if (activeConv) updateConversationMeta(activeConv.id, { mode });
                else createConversation(mode, `${mode} Session`);
              }}
              className="h-9 text-xs w-48"
            >
              {MODES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowContext((v) => !v)}
            >
              <Paperclip className="w-3.5 h-3.5" />
              Context
            </Button>
          </div>
        </div>

        {showContext && (
          <Surface className="p-4 grid sm:grid-cols-3 gap-3 text-xs shrink-0">
            <div>
              <label className="block font-medium mb-1">Attach resume</label>
              <Select
                value={activeConv?.attachedResumeId || ''}
                onChange={(e) => {
                  const id = ensureConv();
                  updateConversationMeta(id, { attachedResumeId: e.target.value || undefined });
                }}
              >
                <option value="">None</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>{r.title}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block font-medium mb-1">Attach interview report</label>
              <Select
                value={activeConv?.attachedInterviewId || ''}
                onChange={(e) => {
                  const id = ensureConv();
                  updateConversationMeta(id, { attachedInterviewId: e.target.value || undefined });
                }}
              >
                <option value="">None</option>
                {interviewHistory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.config.jobRole} ({i.report.overallScore}/100)
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block font-medium mb-1">Job description excerpt</label>
              <Input
                value={activeConv?.attachedJobDescription || ''}
                onChange={(e) => {
                  const id = ensureConv();
                  updateConversationMeta(id, { attachedJobDescription: e.target.value });
                }}
                placeholder="Paste target JD requirements..."
                className="text-xs"
              />
            </div>
          </Surface>
        )}

        <Surface className="flex-1 overflow-y-auto p-5 space-y-4 min-h-0">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-5 py-8">
              <div>
                <h2 className="text-base font-semibold">{activeMode}</h2>
                <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] mt-1 max-w-md">
                  Select a prompt below or attach a resume/interview report for grounded coaching.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5 max-w-xl w-full">
                {(MODE_PROMPTS[activeMode] || MODE_PROMPTS['Career Advisor']).map((q) => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    className="p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020] text-left text-xs text-[#334155] dark:text-[#CBD5E1] hover:border-[#0284C7] cursor-pointer transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-4 py-3 rounded-xl space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-[#0284C7] text-white'
                      : 'bg-[#E2E8F2]/65 dark:bg-[#0A1020] border border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-[#0B1120] dark:text-[#F1F5F9]'
                  }`}
                >
                  <FormattedMessage content={msg.content} />
                  {msg.role === 'assistant' && (
                    <div className="flex justify-end">
                      <button
                        onClick={() => copyMessage(msg.content)}
                        className="inline-flex items-center gap-1 text-[11px] text-[#475569] dark:text-[#22D3EE] hover:text-[#F1F5F9] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        Copy
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {loading && <div className="text-xs text-[#475569] dark:text-[#22D3EE] px-1">Thinking...</div>}
          <div ref={endRef} />
        </Surface>

        <div className="flex gap-2 shrink-0">
          <Textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={`Message ${activeMode}...`}
            className="min-h-[44px] max-h-32"
          />
          <Button onClick={() => sendMessage()} disabled={loading || !input.trim()} className="self-end h-11 px-5">
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
