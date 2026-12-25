import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Check, Flame, Lightbulb, Play, Sparkles, BookOpen, Square } from 'lucide-react';
import { Button, Input, Select, Surface, useToast } from '@/src/components/ui';
import {
  CODING_CATEGORIES,
  CODING_PROBLEMS,
  type CodingLang,
} from '@/src/data/codingChallenges';
import { useAppStore } from '@/src/store/useAppStore';
import { api, getApiErrorMessage } from '@/src/lib/api';
import {
  runJsChallengeTests,
  type SandboxErrorType,
  type SandboxRunResult,
} from '@/src/lib/jsSandboxRunner';

const MonacoEditor = lazy(() => import('@monaco-editor/react'));

interface CodeReviewResult {
  verdict: string;
  timeComplexity: string;
  spaceComplexity: string;
  strengths: string[];
  issues: string[];
  improvedHint: string;
}

export function CodingArena() {
  const {
    solvedProblemIds,
    bookmarkedProblemIds,
    practiceStreak,
    markProblemSolved,
    toggleProblemBookmark,
    logActivity,
    theme,
  } = useAppStore();
  const { toast } = useToast();

  // Deterministic Daily Challenge based on calendar day
  const dailyProblem = useMemo(() => {
    const dayIndex = Math.floor(Date.now() / 86400000) % CODING_PROBLEMS.length;
    return CODING_PROBLEMS[dayIndex];
  }, []);

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('All');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [search, setSearch] = useState('');

  const [problemId, setProblemId] = useState(dailyProblem.id);
  const problem = CODING_PROBLEMS.find((p) => p.id === problemId) || CODING_PROBLEMS[0];
  const [language, setLanguage] = useState<CodingLang>(problem.defaultLang);
  const [code, setCode] = useState(problem.starterCode[problem.defaultLang]);

  const [runResult, setRunResult] = useState<SandboxRunResult | null>(null);
  const [runError, setRunError] = useState<{ type?: SandboxErrorType; message: string } | null>(null);
  const [runningTests, setRunningTests] = useState(false);
  const runAbortRef = useRef<AbortController | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [review, setReview] = useState<CodeReviewResult | null>(null);
  const [explainText, setExplainText] = useState<{ mode: 'hint' | 'explanation'; explanation: string; timeComplexity?: string; spaceComplexity?: string } | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);
  const [useFallbackEditor, setUseFallbackEditor] = useState(false);

  useEffect(() => {
    return () => {
      runAbortRef.current?.abort();
    };
  }, []);

  const cancelRunningTests = () => {
    runAbortRef.current?.abort();
    runAbortRef.current = null;
    setRunningTests(false);
  };

  const filtered = CODING_PROBLEMS.filter((p) => {
    if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
    if (difficultyFilter !== 'All' && p.difficulty !== difficultyFilter) return false;
    if (onlyBookmarked && !bookmarkedProblemIds.includes(p.id)) return false;
    if (search.trim() && !p.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const selectProblem = (id: string) => {
    cancelRunningTests();
    const p = CODING_PROBLEMS.find((x) => x.id === id) || CODING_PROBLEMS[0];
    setProblemId(id);
    setLanguage(p.defaultLang);
    setCode(p.starterCode[p.defaultLang]);
    setRunResult(null);
    setRunError(null);
    setReview(null);
    setExplainText(null);
  };

  const changeLanguage = (next: CodingLang) => {
    cancelRunningTests();
    setLanguage(next);
    setCode(problem.starterCode[next]);
    setRunResult(null);
    setRunError(null);
  };

  const errorTypeLabel: Record<SandboxErrorType, string> = {
    syntax: 'Syntax Error',
    runtime: 'Runtime Error',
    timeout: 'Execution Timeout',
    security: 'Blocked Action',
    missing_function: 'Missing Function',
  };

  const runTests = async () => {
    cancelRunningTests();
    setRunError(null);
    setRunResult(null);

    if (language !== 'javascript' || !problem.functionName || !problem.testCases) {
      setRunError({
        message:
          'Actual in-browser execution runs isolated JavaScript algorithm challenges with test cases. Arbitrary submitted code is never executed on the backend. Use AI Code Review for TypeScript, Python, SQL, React, and Django challenges.',
      });
      return;
    }

    const controller = new AbortController();
    runAbortRef.current = controller;
    setRunningTests(true);

    try {
      const result = await runJsChallengeTests(code, problem.functionName, problem.testCases, {
        timeoutMs: 2_000,
        signal: controller.signal,
      });

      if (controller.signal.aborted && result.error === 'Execution cancelled.') {
        return;
      }

      if (result.results.length > 0 || result.logs.length > 0) {
        setRunResult(result);
      }

      if (!result.ok) {
        setRunError({
          type: result.errorType,
          message: result.error || 'Execution failed.',
        });
        return;
      }

      if (result.results.length > 0 && result.results.every((r) => r.passed)) {
        markProblemSolved(problem.id);
        logActivity(`Solved coding challenge: ${problem.title}`, 'Coding');
        toast(`All ${result.totalCount} isolated tests passed!`, 'success');
      }
    } finally {
      if (runAbortRef.current === controller) {
        runAbortRef.current = null;
      }
      setRunningTests(false);
    }
  };

  const runAIReview = async () => {
    setReviewing(true);
    setReview(null);
    try {
      const { data } = await api.post('/ai/code-review/', {
        problemTitle: problem.title,
        problemPrompt: problem.description,
        language,
        code,
      });
      setReview(data);
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setReviewing(false);
    }
  };

  const askExplain = async (mode: 'hint' | 'explanation') => {
    setExplainLoading(true);
    try {
      const { data } = await api.post('/ai/coding-explain/', {
        mode,
        problemTitle: problem.title,
        problemPrompt: problem.description,
        language,
        code,
      });
      setExplainText({ mode, ...data });
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setExplainLoading(false);
    }
  };

  const isBookmarked = bookmarkedProblemIds.includes(problem.id);

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Coding Arena</h1>
          <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
            {CODING_PROBLEMS.length} original challenges across 12 topics. Backend code execution is disabled for security.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <button
            onClick={() => selectProblem(dailyProblem.id)}
            className="text-[#0284C7] dark:text-[#7DD3FC] hover:underline cursor-pointer"
          >
            Daily challenge: {dailyProblem.title}
          </button>
          <span className="inline-flex items-center gap-1 text-[#334155] dark:text-[#CBD5E1] tabular-nums">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            {practiceStreak} day streak
          </span>
          <span className="text-[#52637A] dark:text-[#7DD3FC] tabular-nums">
            Solved {solvedProblemIds.length}/{CODING_PROBLEMS.length}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search challenges..."
          className="h-9 w-52 text-xs"
        />
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 w-44 text-xs"
        >
          <option value="All">All categories ({CODING_PROBLEMS.length})</option>
          {CODING_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
        <Select
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          className="h-9 w-36 text-xs"
        >
          <option value="All">All levels</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </Select>
        <Button
          variant={onlyBookmarked ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setOnlyBookmarked((v) => !v)}
        >
          <Bookmark className="w-3.5 h-3.5" />
          Bookmarked ({bookmarkedProblemIds.length})
        </Button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Challenge list + spec */}
        <div className="lg:col-span-5 space-y-4">
          <Surface className="p-2.5 max-h-72 overflow-y-auto space-y-0.5">
            {filtered.map((p) => {
              const solved = solvedProblemIds.includes(p.id);
              const bm = bookmarkedProblemIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => selectProblem(p.id)}
                  className={`w-full px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                    p.id === problemId
                      ? 'bg-[#06B6D4]/14 text-[#0369A1] dark:text-[#F1F5F9] font-medium'
                      : 'hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {solved && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                    <span className="truncate">{p.title}</span>
                  </span>
                  <span className="flex items-center gap-2 text-[#475569] dark:text-[#22D3EE] shrink-0">
                    {bm && <Bookmark className="w-3 h-3 fill-[#06B6D4] text-[#0284C7] dark:text-[#7DD3FC]" />}
                    <span>{p.difficulty}</span>
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-6 text-center text-xs text-[#52637A] dark:text-[#7DD3FC]">No challenges match these filters.</div>
            )}
          </Surface>

          <Surface className="p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[#0284C7] dark:text-[#7DD3FC]">
                  {problem.category} · {problem.difficulty}
                </div>
                <h2 className="text-lg font-semibold mt-0.5">{problem.title}</h2>
              </div>
              <button
                onClick={() => toggleProblemBookmark(problem.id)}
                aria-label="Toggle bookmark"
                className="p-1.5 rounded-md hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
              >
                <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-[#06B6D4] text-[#0284C7] dark:text-[#7DD3FC]' : 'text-[#475569]'}`} />
              </button>
            </div>

            <p className="text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{problem.description}</p>

            <div className="space-y-2">
              {problem.examples.map((ex, i) => (
                <div key={i} className="p-3 rounded-lg bg-[#F8FBFF] dark:bg-[#0A1020] font-mono-code text-xs space-y-1">
                  <div><span className="text-[#52637A] dark:text-[#7DD3FC]">Input:</span> {ex.input}</div>
                  <div><span className="text-[#52637A] dark:text-[#7DD3FC]">Output:</span> {ex.output}</div>
                  {ex.explanation && <div className="font-sans text-[11px] text-[#52637A] dark:text-[#7DD3FC]">{ex.explanation}</div>}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] flex flex-wrap items-center justify-between gap-2 text-xs text-[#52637A] dark:text-[#7DD3FC]">
              <span>Target Time: <strong className="font-mono-code text-[#0B1120] dark:text-white">{problem.timeComplexity}</strong></span>
              <span>Space: <strong className="font-mono-code text-[#0B1120] dark:text-white">{problem.spaceComplexity}</strong></span>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => askExplain('hint')} disabled={explainLoading}>
                <Lightbulb className="w-3.5 h-3.5" />
                AI Hint
              </Button>
              <Button variant="outline" size="sm" onClick={() => askExplain('explanation')} disabled={explainLoading}>
                <BookOpen className="w-3.5 h-3.5" />
                Solution Explanation
              </Button>
            </div>

            {explainText && (
              <div className="p-3.5 rounded-lg border border-[#06B6D4]/40 bg-[#06B6D4]/6 text-xs space-y-1.5">
                <div className="font-semibold text-[#0284C7] dark:text-[#7DD3FC]">
                  AI-generated {explainText.mode === 'hint' ? 'hint' : 'complexity explanation'}
                </div>
                <p className="text-[#334155] dark:text-[#E2E8F0] whitespace-pre-line leading-relaxed">
                  {explainText.explanation}
                </p>
                {(explainText.timeComplexity || explainText.spaceComplexity) && (
                  <p className="font-mono-code text-[11px] text-[#52637A] dark:text-[#7DD3FC] pt-1">
                    Time: {explainText.timeComplexity || problem.timeComplexity} · Space: {explainText.spaceComplexity || problem.spaceComplexity}
                  </p>
                )}
              </div>
            )}
          </Surface>
        </div>

        {/* Right: Monaco Editor + clearly separated Execution vs AI Review */}
        <div className="lg:col-span-7 space-y-4">
          <Surface className="overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Select
                  value={language}
                  onChange={(e) => changeLanguage(e.target.value as CodingLang)}
                  className="h-8 w-36 text-xs"
                >
                  <option value="javascript">JavaScript</option>
                  <option value="typescript">TypeScript</option>
                  <option value="python">Python</option>
                  <option value="sql">SQL</option>
                </Select>
                <button
                  onClick={() => setUseFallbackEditor((v) => !v)}
                  className="text-[11px] text-[#52637A] dark:text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  {useFallbackEditor ? 'Use Monaco' : 'Simple editor'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={runAIReview} disabled={reviewing}>
                  <Sparkles className="w-3.5 h-3.5" />
                  {reviewing ? 'Reviewing...' : 'AI Code Review'}
                </Button>
                {runningTests ? (
                  <Button size="sm" variant="outline" onClick={cancelRunningTests}>
                    <Square className="w-3.5 h-3.5" />
                    Stop
                  </Button>
                ) : (
                  <Button size="sm" onClick={runTests}>
                    <Play className="w-3.5 h-3.5" />
                    Run JS Tests
                  </Button>
                )}
              </div>
            </div>

            {useFallbackEditor ? (
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                rows={16}
                className="w-full p-4 bg-[#060B17] text-[#F1F5F9] font-mono-code text-xs leading-6 focus:outline-none"
              />
            ) : (
              <div className="h-[380px] bg-[#060B17]">
                <Suspense
                  fallback={
                    <textarea
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      spellCheck={false}
                      rows={16}
                      className="w-full h-full p-4 bg-[#060B17] text-[#F1F5F9] font-mono-code text-xs leading-6 focus:outline-none"
                    />
                  }
                >
                  <MonacoEditor
                    height="380px"
                    language={language}
                    theme={theme === 'light' ? 'light' : 'vs-dark'}
                    value={code}
                    onChange={(val) => setCode(val || '')}
                    options={{
                      minimap: { enabled: false },
                      fontSize: 13,
                      fontFamily: 'JetBrains Mono, monospace',
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                    }}
                  />
                </Suspense>
              </div>
            )}
          </Surface>

          {runError && (
            <div className="p-3 rounded-lg border border-amber-400/50 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200 space-y-1">
              {runError.type && (
                <div className="font-semibold">{errorTypeLabel[runError.type]}</div>
              )}
              <div className="font-mono-code break-words">{runError.message}</div>
            </div>
          )}

          {runResult && (
            <Surface className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold">
                  Isolated Sandbox Execution Results (JavaScript)
                </h3>
                <span className="text-[11px] font-mono-code text-[#52637A] dark:text-[#7DD3FC] tabular-nums">
                  {runResult.passedCount}/{runResult.totalCount} passed · {runResult.durationMs.toFixed(1)} ms
                </span>
              </div>
              {runResult.results.length > 0 && (
                <div className="space-y-2 text-xs font-mono-code">
                  {runResult.results.map((t, i) => (
                    <div
                      key={i}
                      className={`p-2.5 rounded-lg border ${
                        t.passed
                          ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/20'
                          : 'border-red-500/40 bg-red-50 dark:bg-red-950/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-sans font-semibold mb-1">
                        <span>
                          Case {i + 1}: {t.passed ? 'Passed' : 'Failed'}
                          {t.errorType ? ` (${errorTypeLabel[t.errorType]})` : ''}
                        </span>
                        <span className="font-mono-code font-normal text-[11px] text-[#52637A] dark:text-[#7DD3FC] tabular-nums">
                          {t.durationMs.toFixed(1)} ms
                        </span>
                      </div>
                      <div className="break-words">Input: {t.input}</div>
                      <div className="break-words">Expected: {t.expected} · Actual: {t.actual}</div>
                    </div>
                  ))}
                </div>
              )}
              {runResult.logs.length > 0 && (
                <div className="pt-2 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] space-y-1">
                  <div className="text-[11px] font-semibold text-[#52637A] dark:text-[#7DD3FC]">Console output</div>
                  <pre className="p-2.5 rounded-lg bg-[#F8FBFF] dark:bg-[#0A1020] font-mono-code text-[11px] text-[#334155] dark:text-[#CBD5E1] overflow-x-auto whitespace-pre-wrap">
                    {runResult.logs.join('\n')}
                  </pre>
                </div>
              )}
            </Surface>
          )}

          {review && (
            <Surface className="p-5 space-y-3 text-xs border-[#06B6D4]/40">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">AI-Generated Code Review · {review.verdict}</h3>
                <span className="font-mono-code text-[#52637A] dark:text-[#7DD3FC]">
                  Time {review.timeComplexity} · Space {review.spaceComplexity}
                </span>
              </div>
              <p className="text-[11px] text-[#52637A] dark:text-[#7DD3FC]">
                Note: This is an AI-generated review, not an executed test result.
              </p>
              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                <div>
                  <div className="font-semibold mb-1">Strengths</div>
                  <ul className="space-y-1 text-[#334155] dark:text-[#CBD5E1]">
                    {review.strengths.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold mb-1">Issues &amp; edge cases</div>
                  <ul className="space-y-1 text-[#334155] dark:text-[#CBD5E1]">
                    {review.issues.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
              </div>
              <p className="text-[#334155] dark:text-[#CBD5E1] pt-2 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                <strong>Suggestion:</strong> {review.improvedHint}
              </p>
            </Surface>
          )}
        </div>
      </div>
    </div>
  );
}
