import { useEffect, useState } from 'react';
import { Clock, Info, Sparkles, Target } from 'lucide-react';
import { Button, Select, Surface, useToast } from '@/src/components/ui';
import { ASSESSMENT_TOPICS, SKILL_QUIZ_TRACKS, type SkillQuizTrack } from '@/src/data/codingChallenges';
import { useAppStore } from '@/src/store/useAppStore';
import { api, getApiErrorMessage } from '@/src/lib/api';
import { formatRelativeTime, uid } from '@/src/lib/utils';

type Difficulty = 'Foundational' | 'Standard' | 'Advanced';
type QuestionType =
  | 'Multiple-choice'
  | 'Technical theory'
  | 'Scenario-based'
  | 'Debugging'
  | 'Code interpretation'
  | 'SQL assessment'
  | 'Framework assessment';

const QUESTION_TYPES: QuestionType[] = [
  'Multiple-choice',
  'Technical theory',
  'Scenario-based',
  'Debugging',
  'Code interpretation',
  'SQL assessment',
  'Framework assessment',
];

function formatTimer(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function SkillAssessment() {
  const { skillAttempts, addSkillAttempt, incrementAIUsage } = useAppStore();
  const { toast } = useToast();

  const [activeTrack, setActiveTrack] = useState<SkillQuizTrack | null>(null);
  const [activeDifficulty, setActiveDifficulty] = useState<Difficulty>('Standard');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  // Timed assessment controls
  const [timedMode, setTimedMode] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Custom AI Assessment Builder state
  const [selectedTopic, setSelectedTopic] = useState<string>(ASSESSMENT_TOPICS[0]);
  const [difficulty, setDifficulty] = useState<Difficulty>('Standard');
  const [questionType, setQuestionType] = useState<QuestionType>('Scenario-based');
  const [questionCount, setQuestionCount] = useState<number>(4);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!activeTrack || submitted || !timedMode || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTrack, submitted, timedMode, secondsLeft]);

  const finish = (trackOverride?: SkillQuizTrack) => {
    const track = trackOverride || activeTrack;
    if (!track || submitted) return;
    let score = 0;
    const weakTopics: string[] = [];
    track.questions.forEach((q, idx) => {
      if (answers[idx] === q.correctIndex) score += 1;
      else if (!weakTopics.includes(q.topic)) weakTopics.push(q.topic);
    });
    addSkillAttempt({
      id: uid('qa'),
      track: track.name,
      difficulty: activeDifficulty,
      score,
      total: track.questions.length,
      createdAt: new Date().toISOString(),
      weakTopics,
    });
    setSubmitted(true);
  };

  useEffect(() => {
    if (activeTrack && !submitted && timedMode && secondsLeft === 0) {
      finish(activeTrack);
      toast('Time is up — assessment submitted automatically.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft]);

  const startTrack = (track: SkillQuizTrack, diff: Difficulty = 'Standard') => {
    setActiveTrack(track);
    setActiveDifficulty(diff);
    setIndex(0);
    setAnswers({});
    setSubmitted(false);
    setSecondsLeft(track.questions.length * 90);
  };

  const generateWithAI = async () => {
    setGenerating(true);
    try {
      const { data } = await api.post('/ai/assessment-generate/', {
        topic: selectedTopic,
        difficulty,
        questionType,
        count: questionCount,
      });
      const qs = Array.isArray(data?.questions) ? data.questions : [];
      if (qs.length === 0) {
        toast('Could not generate assessment questions. Try another topic.', 'error');
        return;
      }
      const normalized: SkillQuizTrack = {
        id: uid('ai_track'),
        name: `${selectedTopic} · ${questionType}`,
        description: `AI-assisted ${difficulty.toLowerCase()} practice assessment covering ${selectedTopic}.`,
        questions: qs.map((q: { topic?: string; prompt?: string; options?: string[]; correctIndex?: number; explanation?: string }, i: number) => ({
          id: uid(`q_${i}`),
          topic: q.topic || selectedTopic,
          prompt: q.prompt || 'Review the question and select the best answer.',
          options: Array.isArray(q.options) && q.options.length === 4 ? q.options : ['Option A', 'Option B', 'Option C', 'Option D'],
          correctIndex: typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < 4 ? q.correctIndex : 0,
          explanation: q.explanation || 'No explanation provided.',
        })),
      };
      incrementAIUsage();
      startTrack(normalized, difficulty);
      toast('Generated custom assessment', 'success');
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setGenerating(false);
    }
  };

  // Compute aggregated weak topics across history for Skill Gap Report
  const topicGapCounts = new Map<string, number>();
  for (const attempt of skillAttempts) {
    for (const wt of attempt.weakTopics) {
      topicGapCounts.set(wt, (topicGapCounts.get(wt) || 0) + 1);
    }
  }
  const rankedGaps = [...topicGapCounts.entries()].sort((a, b) => b[1] - a[1]);

  if (activeTrack && !submitted) {
    const q = activeTrack.questions[index];
    const answeredCount = Object.keys(answers).length;
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#52637A] dark:text-[#7DD3FC]">
          <span>
            {activeTrack.name} · {activeDifficulty} · Question {index + 1} of {activeTrack.questions.length}
          </span>
          <div className="flex items-center gap-4">
            {timedMode && (
              <span className={`inline-flex items-center gap-1.5 font-mono-code font-medium ${secondsLeft < 60 ? 'text-red-500' : 'text-[#334155] dark:text-[#E2E8F0]'}`}>
                <Clock className="w-3.5 h-3.5" />
                {formatTimer(secondsLeft)}
              </span>
            )}
            <button onClick={() => setActiveTrack(null)} className="hover:underline cursor-pointer">
              Exit
            </button>
          </div>
        </div>

        <div className="h-1.5 rounded-full bg-[#E2E8F2] dark:bg-[#162036] overflow-hidden">
          <div
            className="h-full bg-[#0284C7] transition-all duration-300"
            style={{ width: `${Math.round(((index + 1) / activeTrack.questions.length) * 100)}%` }}
          />
        </div>

        <Surface className="p-6 space-y-5">
          <div className="text-xs font-medium text-[#0284C7] dark:text-[#7DD3FC]">{q.topic}</div>
          <h2 className="text-lg font-semibold leading-snug whitespace-pre-wrap">{q.prompt}</h2>
          <div className="space-y-2.5">
            {q.options.map((opt, i) => (
              <button
                key={i}
                onClick={() => setAnswers((prev) => ({ ...prev, [index]: i }))}
                className={`w-full text-left p-3.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                  answers[index] === i
                    ? 'border-[#0284C7] bg-[#06B6D4]/10'
                    : 'border-[#C8D6E8]/85 dark:border-[#1E2D4A] hover:bg-[#F8FBFF] dark:hover:bg-[#162036]'
                }`}
              >
                <span className="font-mono-code text-xs text-[#475569] dark:text-[#22D3EE] mr-2.5">
                  {String.fromCharCode(65 + i)}.
                </span>
                {opt}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
            <Button
              variant="outline"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
            >
              Previous
            </Button>
            <span className="text-xs text-[#52637A] dark:text-[#7DD3FC]">
              {answeredCount}/{activeTrack.questions.length} answered
            </span>
            {index < activeTrack.questions.length - 1 ? (
              <Button onClick={() => setIndex((i) => i + 1)} disabled={answers[index] === undefined}>
                Next
              </Button>
            ) : (
              <Button onClick={() => finish()} disabled={answers[index] === undefined}>
                Submit Assessment
              </Button>
            )}
          </div>
        </Surface>
      </div>
    );
  }

  if (activeTrack && submitted) {
    const score = activeTrack.questions.filter((q, idx) => answers[idx] === q.correctIndex).length;
    const pct = Math.round((score / activeTrack.questions.length) * 100);
    const missedTopics = Array.from(
      new Set(
        activeTrack.questions
          .filter((q, idx) => answers[idx] !== q.correctIndex)
          .map((q) => q.topic)
      )
    );
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">{activeTrack.name} Results</h1>
            <p className="text-sm text-[#52637A] dark:text-[#7DD3FC] mt-0.5">
              {activeDifficulty} · Scored {score} of {activeTrack.questions.length} ({pct}%)
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => startTrack(activeTrack, activeDifficulty)}>
              Retake
            </Button>
            <Button onClick={() => setActiveTrack(null)}>Back to Center</Button>
          </div>
        </div>

        <Surface className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#52637A] dark:text-[#7DD3FC]">Recommended focus areas</div>
            <p className="text-sm mt-1">
              {missedTopics.length > 0
                ? `Review ${missedTopics.join(', ')} and add targeted practice to your Career Roadmap.`
                : 'Strong performance across every question in this practice set.'}
            </p>
          </div>
          <div className="font-display text-3xl font-bold tabular-nums text-[#0284C7] dark:text-[#7DD3FC] shrink-0">
            {pct}%
          </div>
        </Surface>

        <div className="space-y-4">
          {activeTrack.questions.map((q, idx) => {
            const correct = answers[idx] === q.correctIndex;
            const picked = answers[idx];
            return (
              <Surface key={q.id} className="p-5 space-y-2 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-medium whitespace-pre-wrap">{q.prompt}</span>
                  <span className={`text-xs font-semibold shrink-0 ${correct ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {correct ? 'Correct' : 'Review'}
                  </span>
                </div>
                {picked !== undefined && !correct && (
                  <p className="text-xs text-red-500">
                    Your answer: {q.options[picked]}
                  </p>
                )}
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  Correct answer: {q.options[q.correctIndex]}
                </p>
                <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{q.explanation}</p>
              </Surface>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Skill Assessment Center</h1>
          <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
            Timed practice assessments across 11 core topics with explanations and skill gap tracking.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
          <input
            type="checkbox"
            checked={timedMode}
            onChange={(e) => setTimedMode(e.target.checked)}
            className="accent-[#0284C7]"
          />
          <span>Timed mode (90s / question)</span>
        </label>
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020] text-xs text-[#334155] dark:text-[#CBD5E1]">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0284C7] dark:text-[#7DD3FC]" />
        <span>
          These assessments are self-study benchmarks generated for interview and skill readiness. They are not accredited certifications or formal qualifications.
        </span>
      </div>

      {/* Custom AI Assessment Generator */}
      <Surface className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#0284C7] dark:text-[#7DD3FC]" />
          <h2 className="text-base font-semibold">Generate custom practice assessment</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Topic</label>
            <Select value={selectedTopic} onChange={(e) => setSelectedTopic(e.target.value)}>
              {ASSESSMENT_TOPICS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Question type</label>
            <Select value={questionType} onChange={(e) => setQuestionType(e.target.value as QuestionType)}>
              {QUESTION_TYPES.map((qt) => (
                <option key={qt} value={qt}>{qt}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Difficulty</label>
            <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              <option value="Foundational">Foundational</option>
              <option value="Standard">Standard</option>
              <option value="Advanced">Advanced</option>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Questions</label>
            <Select value={String(questionCount)} onChange={(e) => setQuestionCount(Number(e.target.value))}>
              <option value="3">3 questions</option>
              <option value="4">4 questions</option>
              <option value="5">5 questions</option>
              <option value="6">6 questions</option>
            </Select>
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={generateWithAI} disabled={generating}>
            <Sparkles className="w-4 h-4" />
            {generating ? 'Generating questions...' : 'Start AI-Assisted Assessment'}
          </Button>
        </div>
      </Surface>

      {/* Starter Tracks */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold">Built-in practice tracks</h2>
        <div className="grid md:grid-cols-3 gap-5">
          {SKILL_QUIZ_TRACKS.map((track) => (
            <Surface key={track.id} className="p-6 flex flex-col justify-between gap-6">
              <div>
                <h3 className="text-lg font-semibold">{track.name}</h3>
                <p className="mt-2 text-sm text-[#334155] dark:text-[#CBD5E1]">{track.description}</p>
                <p className="mt-3 text-xs text-[#52637A] dark:text-[#7DD3FC]">{track.questions.length} structured questions</p>
              </div>
              <Button variant="outline" onClick={() => startTrack(track, 'Standard')} className="w-full justify-center">
                Start Track
              </Button>
            </Surface>
          ))}
        </div>
      </div>

      {/* Skill Gap Report & History */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#0284C7] dark:text-[#7DD3FC]" />
            <h2 className="text-base font-semibold">Skill gap report</h2>
          </div>
          {rankedGaps.length === 0 ? (
            <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] leading-relaxed">
              Complete an assessment to surface topics that deserve additional study and revision.
            </p>
          ) : (
            <div className="space-y-3">
              {rankedGaps.slice(0, 6).map(([topic, count]) => (
                <div key={topic} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{topic}</span>
                    <span className="font-mono-code text-[#52637A] dark:text-[#7DD3FC]">Missed in {count} attempt{count === 1 ? '' : 's'}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E2E8F2] dark:bg-[#162036] overflow-hidden">
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${Math.min(100, (count / Math.max(1, rankedGaps[0][1])) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-7 p-6 space-y-4">
          <h2 className="text-base font-semibold">Assessment history</h2>
          {skillAttempts.length === 0 ? (
            <p className="text-xs text-[#52637A] dark:text-[#7DD3FC]">No completed attempts yet.</p>
          ) : (
            <div className="divide-y divide-[#C8D6E8]/75 dark:divide-[#1E2D4A] text-xs">
              {skillAttempts.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-sm">
                      {a.track}
                      {a.difficulty && <span className="ml-2 text-xs font-normal text-[#52637A] dark:text-[#7DD3FC]">({a.difficulty})</span>}
                    </div>
                    <div className="text-[#52637A] dark:text-[#7DD3FC] mt-0.5">
                      {a.weakTopics.length > 0 ? `Review: ${a.weakTopics.join(', ')}` : 'All topics answered accurately'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-code font-semibold text-sm">{a.score}/{a.total}</div>
                    <div className="text-[#475569] dark:text-[#22D3EE]">{formatRelativeTime(a.createdAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}
