import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Mic,
  MicOff,
  Pause,
  Play,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button, Input, ScoreRing, Select, Surface, Textarea, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import { resumeToPlainText } from '@/src/lib/atsEngine';
import { api, getApiErrorMessage } from '@/src/lib/api';
import { exportInterviewReportPDF } from '@/src/lib/exporters';
import { formatRelativeTime, uid } from '@/src/lib/utils';
import type {
  InterviewConfig,
  InterviewMode,
  InterviewSessionRecord,
  InterviewTurn,
} from '@/src/types';

const INTERVIEW_MODES: InterviewMode[] = [
  'HR Interview',
  'Technical Interview',
  'Behavioral Interview',
  'Situational Interview',
  'Managerial Interview',
  'Coding Interview',
  'Fresher Interview',
  'Experienced Professional',
  'Job-Description Based',
  'Resume Based',
];

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function InterviewLab() {
  const { resumes, interviewHistory, addInterviewRecord, accounts, currentUserId } = useAppStore();
  const { toast } = useToast();
  const user = accounts.find((a) => a.id === currentUserId);

  const [phase, setPhase] = useState<'setup' | 'room' | 'report'>('setup');
  const [config, setConfig] = useState<InterviewConfig>({
    mode: 'Technical Interview',
    jobRole: user?.profile.desiredRole || 'Full Stack Software Engineer',
    experienceLevel: 'Mid-Level (2-5 yrs)',
    difficulty: 'Standard',
    durationMinutes: 15,
    questionCount: 4,
    language: 'en',
    resumeContext: resumes[0] ? resumeToPlainText(resumes[0]) : '',
    jobDescription: '',
    inputMode: 'text',
    realisticMode: false,
  });

  // Active session state
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [currentQ, setCurrentQ] = useState<{
    acknowledgment: string;
    question: string;
    competency: string;
    hint?: string;
  } | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const [listening, setListening] = useState(false);
  const [reportRecord, setReportRecord] = useState<InterviewSessionRecord | null>(null);

  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  // Timer
  useEffect(() => {
    if (phase !== 'room' || paused) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase, paused]);

  // Stop speech on unmount
  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
      recogRef.current?.stop();
    };
  }, []);

  const speakText = (text: string) => {
    if (!speechEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = config.language === 'ta' ? 'ta-IN' : 'en-US';
      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeaking(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      recogRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      toast('Browser speech recognition is unavailable here. Use text input instead.', 'error');
      return;
    }
    try {
      const recog = new SR();
      recog.lang = config.language === 'ta' ? 'ta-IN' : 'en-US';
      recog.continuous = true;
      recog.interimResults = true;
      recog.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += `${event.results[i][0].transcript} `;
        }
        setAnswerText(transcript.trim());
      };
      recog.onerror = () => {
        setListening(false);
        toast('Microphone permission denied or unavailable. You can type your answer.', 'error');
      };
      recog.onend = () => setListening(false);
      recogRef.current = recog;
      recog.start();
      setListening(true);
    } catch {
      setListening(false);
      toast('Unable to start microphone input. Use text mode.', 'error');
    }
  };

  const fetchNextQuestion = async (nextTurns: InterviewTurn[]) => {
    setLoadingAI(true);
    try {
      const { data } = await api.post('/ai/interview/next/', {
        config,
        history: nextTurns.map((t) => ({ question: t.question, answer: t.skipped ? '[Skipped]' : t.answer })),
        questionIndex: nextTurns.length,
      });
      setCurrentQ(data);
      speakText(`${data.acknowledgment ? data.acknowledgment + ' ' : ''}${data.question}`);
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setLoadingAI(false);
    }
  };

  const finishInterview = async (finalTurns: InterviewTurn[]) => {
    window.speechSynthesis?.cancel();
    recogRef.current?.stop();
    setListening(false);
    setLoadingAI(true);
    try {
      const { data } = await api.post('/ai/interview/report/', {
        config,
        history: finalTurns.map((t) => ({
          question: t.question,
          competency: t.competency,
          answer: t.skipped ? '[Skipped]' : t.answer,
        })),
      });
      const record: InterviewSessionRecord = {
        id: uid('int'),
        createdAt: new Date().toISOString(),
        config,
        turns: finalTurns,
        report: data,
        durationSeconds: elapsedSec,
      };
      addInterviewRecord(record);
      setReportRecord(record);
      setPhase('report');
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setLoadingAI(false);
    }
  };

  const startSession = async () => {
    if (!config.jobRole.trim()) {
      toast('Enter a target job role first.', 'error');
      return;
    }
    setTurns([]);
    setAnswerText('');
    setElapsedSec(0);
    setPaused(false);
    setPhase('room');
    await fetchNextQuestion([]);
  };

  const submitAnswer = async (skipped = false) => {
    if (!currentQ) return;
    if (!skipped && !answerText.trim()) {
      toast('Enter or dictate an answer, or click Skip Question.', 'error');
      return;
    }
    recogRef.current?.stop();
    setListening(false);
    window.speechSynthesis?.cancel();

    const turn: InterviewTurn = {
      question: currentQ.question,
      competency: currentQ.competency,
      acknowledgment: currentQ.acknowledgment,
      hint: currentQ.hint,
      answer: skipped ? '' : answerText.trim(),
      skipped,
      timestamp: new Date().toISOString(),
    };
    const nextTurns = [...turns, turn];
    setTurns(nextTurns);
    setAnswerText('');

    if (nextTurns.length >= config.questionCount) {
      await finishInterview(nextTurns);
    } else {
      await fetchNextQuestion(nextTurns);
    }
  };

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  // ---------- ROOM VIEW ----------
  if (phase === 'room') {
    return (
      <div className="fixed inset-0 z-50 bg-[#060B17] text-[#F1F5F9] flex flex-col">
        <img
          src="/src/assets/images/interview_room_backdrop_1798173819149.jpg"
          alt="Interview studio backdrop"
          referrerPolicy="no-referrer"
          className="fixed inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
        />
        <div className="relative z-10 flex flex-col h-full">
          {/* Room Header */}
          <div className="h-14 px-6 border-b border-white/10 bg-[#050811]/80 backdrop-blur-md flex items-center justify-between gap-4">
            <div className="text-sm font-medium truncate">
              {config.mode} · <span className="text-[#475569] dark:text-[#22D3EE]">{config.jobRole}</span>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="font-mono-code text-[#7DD3FC]">
                Q{Math.min(turns.length + 1, config.questionCount)}/{config.questionCount}
              </span>
              <span className="font-mono-code text-[#0891B2] dark:text-[#7DD3FC]">{formatTimer(elapsedSec)}</span>
              <button
                onClick={() => setSpeechEnabled((v) => !v)}
                className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
                title={speechEnabled ? 'Mute AI voice' : 'Enable AI voice'}
              >
                {speechEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#52637A] dark:text-[#7DD3FC]" />}
              </button>
              <Button size="sm" variant="outline" onClick={() => setPaused((p) => !p)} className="border-white/20 bg-white/5 text-white hover:bg-white/10">
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                {paused ? 'Resume' : 'Pause'}
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => (turns.length > 0 ? finishInterview(turns) : setPhase('setup'))}
              >
                <Square className="w-3.5 h-3.5" />
                End
              </Button>
            </div>
          </div>

          {/* Center Stage */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-8 flex flex-col items-center justify-center max-w-4xl mx-auto w-full gap-6">
            {/* Animated AI Interviewer Emblem */}
            <div className="flex flex-col items-center gap-3">
              <div
                className={`w-20 h-20 rounded-full border border-[#06B6D4]/60 bg-[#06B6D4]/15 flex items-center justify-center transition-transform duration-300 ${
                  speaking ? 'scale-105 shadow-[0_0_40px_rgba(99,102,241,0.45)]' : ''
                }`}
              >
                <div className="flex items-end gap-1 h-7">
                  {[0.5, 0.9, 1, 0.7, 0.45].map((h, idx) => (
                    <span
                      key={idx}
                      className={`w-1 rounded-full bg-gradient-to-t from-[#06B6D4] to-[#6366F1] transition-all duration-300 ${
                        speaking || loadingAI ? 'animate-pulse' : 'opacity-60'
                      }`}
                      style={{ height: `${(speaking || loadingAI ? h : 0.3) * 28}px` }}
                    />
                  ))}
                </div>
              </div>
              <span className="text-xs text-[#475569] dark:text-[#22D3EE]">
                {loadingAI
                  ? 'Preparing next question...'
                  : speaking
                  ? 'Interviewer speaking'
                  : config.language === 'ta'
                  ? 'Tamil interview session'
                  : 'English interview session'}
              </span>
            </div>

            {/* Question Card */}
            <div className="w-full p-6 rounded-xl border border-white/15 bg-[#0A1020]/92 backdrop-blur-md">
              {currentQ?.acknowledgment && (
                <p className="text-xs text-[#475569] dark:text-[#22D3EE] mb-3">{currentQ.acknowledgment}</p>
              )}
              <div className="text-[11px] font-medium text-[#0891B2] dark:text-[#7DD3FC] mb-1.5">
                {currentQ?.competency || 'Interview Question'}
              </div>
              <p className="text-lg sm:text-xl font-medium leading-relaxed text-white">
                {loadingAI && !currentQ ? 'Generating opening question...' : currentQ?.question}
              </p>
              {!config.realisticMode && currentQ?.hint && (
                <p className="mt-4 pt-3 border-t border-white/10 text-xs text-[#7DD3FC]">
                  Practice hint: {currentQ.hint}
                </p>
              )}
            </div>

            {/* Answer & Mic Input */}
            <div className="w-full space-y-3">
              <textarea
                rows={5}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder={
                  listening
                    ? 'Listening via browser microphone... speak clearly.'
                    : 'Type your answer here or use Microphone controls below. Raw audio is not stored.'
                }
                disabled={loadingAI || paused}
                className="w-full p-4 rounded-xl border border-white/15 bg-[#0A1020]/92 text-sm text-white placeholder:text-[#52637A] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={toggleMic}
                    className={`border-white/20 bg-white/5 text-white hover:bg-white/10 ${
                      listening ? 'border-red-500 text-red-300' : ''
                    }`}
                  >
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    {listening ? 'Stop Mic' : 'Voice Answer'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => submitAnswer(true)}
                    disabled={loadingAI}
                    className="text-[#7DD3FC] hover:bg-white/10"
                  >
                    <SkipForward className="w-4 h-4" />
                    Skip
                  </Button>
                </div>
                <Button onClick={() => submitAnswer(false)} disabled={loadingAI || paused}>
                  {turns.length + 1 >= config.questionCount ? 'Submit & View Report' : 'Submit Answer'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- REPORT VIEW ----------
  if (phase === 'report' && reportRecord) {
    const rep = reportRecord.report;
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Interview Practice Report</h1>
            <p className="text-sm text-[#52637A] dark:text-[#CBD5E1]">
              {reportRecord.config.mode} · {reportRecord.config.jobRole} · {formatTimer(reportRecord.durationSeconds)}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => exportInterviewReportPDF(reportRecord)}>
              <Download className="w-4 h-4" />
              PDF Report
            </Button>
            <Button size="sm" onClick={() => setPhase('setup')}>
              New Session
            </Button>
          </div>
        </div>

        <p className="text-xs text-[#52637A] dark:text-[#CBD5E1] p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020]">
          Evaluation is strictly transcript-based. IsmaAI Career does not infer emotions, honesty, personality, or hiring suitability from facial appearance, voice traits, or biometrics.
        </p>

        <Surface className="p-6">
          <div className="flex flex-col sm:flex-row items-center gap-8">
            <ScoreRing score={rep.overallScore} size={116} strokeWidth={9} label="Practice" />
            <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              {[
                { label: 'Technical', val: rep.technicalKnowledge },
                { label: 'Relevance', val: rep.answerRelevance },
                { label: 'Clarity', val: rep.communicationClarity },
                { label: 'Problem Solving', val: rep.problemSolving },
              ].map((m) => (
                <div key={m.label} className="p-3 rounded-lg bg-[#F8FBFF] dark:bg-[#0A1020]">
                  <div className="font-display text-2xl font-bold tabular-nums">{m.val}</div>
                  <div className="text-xs text-[#52637A] dark:text-[#7DD3FC] mt-0.5">{m.label}</div>
                </div>
              ))}
            </div>
          </div>
        </Surface>

        <div className="grid md:grid-cols-2 gap-6">
          <Surface className="p-6">
            <h2 className="text-sm font-semibold mb-3">Strengths</h2>
            <ul className="space-y-2 text-xs text-[#334155] dark:text-[#CBD5E1]">
              {rep.strengths.map((s, i) => (
                <li key={i}>• {s}</li>
              ))}
            </ul>
          </Surface>
          <Surface className="p-6">
            <h2 className="text-sm font-semibold mb-3">Areas to improve</h2>
            <ul className="space-y-2 text-xs text-[#334155] dark:text-[#CBD5E1]">
              {rep.improvements.map((s, i) => (
                <li key={i}>• {s}</li>
              ))}
            </ul>
          </Surface>
        </div>

        <Surface className="p-6 space-y-2">
          <h2 className="text-sm font-semibold">STAR method analysis</h2>
          <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{rep.starAnalysis}</p>
        </Surface>

        <Surface className="p-6 space-y-4">
          <h2 className="text-sm font-semibold">Question-by-question feedback</h2>
          <div className="divide-y divide-[#C8D6E8]/75 dark:divide-[#1E2D4A]">
            {rep.questionFeedback.map((qf, idx) => (
              <div key={idx} className="py-4 first:pt-0 last:pb-0 space-y-1.5 text-xs">
                <div className="flex items-start justify-between gap-4">
                  <div className="font-medium text-sm text-[#0B1120] dark:text-white">
                    Q{idx + 1}. {qf.question}
                  </div>
                  <span className="font-mono-code font-semibold shrink-0">{qf.score}/100</span>
                </div>
                <p className="text-[#334155] dark:text-[#CBD5E1]">{qf.feedback}</p>
                <p className="text-[#52637A] dark:text-[#7DD3FC]">
                  <strong className="text-[#334155] dark:text-[#E2E8F0]">Suggested direction:</strong>{' '}
                  {qf.suggestedAnswer}
                </p>
              </div>
            ))}
          </div>
        </Surface>

        <Surface className="p-6 space-y-3">
          <h2 className="text-sm font-semibold">Recommended study topics &amp; next plan</h2>
          <p className="text-xs text-[#0284C7] dark:text-[#7DD3FC]">
            {rep.recommendedTopics.join(' · ')}
          </p>
          <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{rep.nextPlan}</p>
        </Surface>
      </div>
    );
  }

  // ---------- SETUP VIEW ----------
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Interview Lab</h1>
        <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
          Practice adaptive mock interviews in English or Tamil with optional browser voice controls and transcript-only feedback.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-7 p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Interview mode</label>
              <Select
                value={config.mode}
                onChange={(e) => setConfig({ ...config, mode: e.target.value as InterviewMode })}
              >
                {INTERVIEW_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Language</label>
              <Select
                value={config.language}
                onChange={(e) => setConfig({ ...config, language: e.target.value as 'en' | 'ta' })}
              >
                <option value="en">English</option>
                <option value="ta">Tamil (தமிழ்)</option>
              </Select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Target job role</label>
              <Input
                value={config.jobRole}
                onChange={(e) => setConfig({ ...config, jobRole: e.target.value })}
                placeholder="e.g., Frontend Engineer"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Experience level</label>
              <Select
                value={config.experienceLevel}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    experienceLevel: e.target.value as InterviewConfig['experienceLevel'],
                  })
                }
              >
                <option>Student / Fresher</option>
                <option>Junior (0-2 yrs)</option>
                <option>Mid-Level (2-5 yrs)</option>
                <option>Senior (5+ yrs)</option>
                <option>Lead / Manager</option>
              </Select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Difficulty</label>
              <Select
                value={config.difficulty}
                onChange={(e) =>
                  setConfig({ ...config, difficulty: e.target.value as InterviewConfig['difficulty'] })
                }
              >
                <option>Foundational</option>
                <option>Standard</option>
                <option>Challenging</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Questions</label>
              <Select
                value={String(config.questionCount)}
                onChange={(e) => setConfig({ ...config, questionCount: Number(e.target.value) })}
              >
                <option value="3">3 questions</option>
                <option value="4">4 questions</option>
                <option value="5">5 questions</option>
                <option value="7">7 questions</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Duration target</label>
              <Select
                value={String(config.durationMinutes)}
                onChange={(e) => setConfig({ ...config, durationMinutes: Number(e.target.value) })}
              >
                <option value="10">10 min</option>
                <option value="15">15 min</option>
                <option value="25">25 min</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">Job description context (optional)</label>
            <Textarea
              rows={3}
              value={config.jobDescription}
              onChange={(e) => setConfig({ ...config, jobDescription: e.target.value })}
              placeholder="Paste role details for tailored follow-up questions..."
              className="text-xs"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={config.realisticMode}
              onChange={(e) => setConfig({ ...config, realisticMode: e.target.checked })}
              className="accent-[#0284C7]"
            />
            <span>Realistic interview mode (hides coaching hints during the session)</span>
          </label>

          <Button size="lg" onClick={startSession} className="w-full justify-center">
            Enter Interview Room
          </Button>
        </Surface>

        <div className="lg:col-span-5 space-y-6">
          <div className="relative rounded-xl overflow-hidden border border-[#C8D6E8]/85 dark:border-[#1E2D4A] aspect-[16/9]">
            <img
              src="/src/assets/images/interview_room_backdrop_1798173819149.jpg"
              alt="Interview room preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/92 via-[#0A1020]/38 to-transparent p-5 flex flex-col justify-end">
              <div className="text-xs text-[#0891B2] dark:text-[#7DD3FC]">Focused voice &amp; text room</div>
              <div className="text-sm font-medium text-white mt-0.5">
                Adaptive follow-ups · Browser Speech APIs · Zero raw audio saved
              </div>
            </div>
          </div>

          <Surface className="p-5">
            <h2 className="text-sm font-semibold mb-3">Past interview sessions</h2>
            {interviewHistory.length === 0 ? (
              <p className="text-xs text-[#52637A] dark:text-[#7DD3FC]">Completed sessions and downloadable reports will appear here.</p>
            ) : (
              <div className="divide-y divide-[#C8D6E8]/75 dark:divide-[#1E2D4A]">
                {interviewHistory.map((sess) => (
                  <button
                    key={sess.id}
                    onClick={() => {
                      setReportRecord(sess);
                      setPhase('report');
                    }}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left text-xs hover:text-[#0284C7] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{sess.config.jobRole}</div>
                      <div className="text-[11px] text-[#52637A] dark:text-[#7DD3FC] truncate">
                        {sess.config.mode} · {formatRelativeTime(sess.createdAt)}
                      </div>
                    </div>
                    <span className="font-mono-code font-semibold shrink-0">{sess.report.overallScore}/100</span>
                  </button>
                ))}
              </div>
            )}
          </Surface>
        </div>
      </div>
    </div>
  );
}
