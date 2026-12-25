import type {
  SandboxErrorType,
  SandboxRunResult,
  SandboxTestCase,
  SandboxTestCaseResult,
} from './jsInterpreter';

export type { SandboxErrorType, SandboxRunResult, SandboxTestCase, SandboxTestCaseResult };

export interface SandboxRunnerOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

const DEFAULT_TIMEOUT_MS = 2_000;

const VALID_ERROR_TYPES = new Set<SandboxErrorType>([
  'syntax',
  'runtime',
  'timeout',
  'security',
  'missing_function',
]);

function isValidResult(data: unknown): data is SandboxRunResult {
  if (typeof data !== 'object' || data === null) return false;
  const obj = data as Record<string, unknown>;
  if (typeof obj.ok !== 'boolean') return false;
  if (typeof obj.durationMs !== 'number' || !Number.isFinite(obj.durationMs)) return false;
  if (typeof obj.passedCount !== 'number' || typeof obj.totalCount !== 'number') return false;
  if (!Array.isArray(obj.results) || !Array.isArray(obj.logs)) return false;
  if (
    obj.errorType !== undefined &&
    !VALID_ERROR_TYPES.has(obj.errorType as SandboxErrorType)
  ) {
    return false;
  }
  for (const item of obj.results) {
    if (typeof item !== 'object' || item === null) return false;
    const r = item as Record<string, unknown>;
    if (
      typeof r.passed !== 'boolean' ||
      typeof r.input !== 'string' ||
      typeof r.expected !== 'string' ||
      typeof r.actual !== 'string' ||
      typeof r.durationMs !== 'number' ||
      !Number.isFinite(r.durationMs)
    ) {
      return false;
    }
  }
  for (const log of obj.logs) {
    if (typeof log !== 'string') return false;
  }
  return true;
}

export function runJsChallengeTests(
  code: string,
  functionName: string,
  testCases: SandboxTestCase[],
  options: SandboxRunnerOptions = {}
): Promise<SandboxRunResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsed = () =>
    Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt) * 100) / 100;

  if (typeof Worker === 'undefined') {
    return Promise.resolve({
      ok: false,
      errorType: 'security',
      error:
        'Isolated Web Worker execution is unavailable in this browser. Execution is disabled for security.',
      durationMs: elapsed(),
      passedCount: 0,
      totalCount: testCases.length,
      results: [],
      logs: [],
    });
  }

  return new Promise<SandboxRunResult>((resolve) => {
    const requestId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    let worker: Worker | null = null;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (options.signal) {
        options.signal.removeEventListener('abort', onAbort);
      }
      if (worker) {
        worker.terminate();
        worker = null;
      }
    };

    const finish = (result: SandboxRunResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onAbort = () => {
      finish({
        ok: false,
        errorType: 'timeout',
        error: 'Execution cancelled.',
        durationMs: elapsed(),
        passedCount: 0,
        totalCount: testCases.length,
        results: [],
        logs: [],
      });
    };

    if (options.signal?.aborted) {
      onAbort();
      return;
    }

    try {
      worker = new Worker(new URL('./jsSandbox.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch (err) {
      finish({
        ok: false,
        errorType: 'security',
        error: `Failed to initialize isolated sandbox worker: ${err instanceof Error ? err.message : String(err)}`,
        durationMs: elapsed(),
        passedCount: 0,
        totalCount: testCases.length,
        results: [],
        logs: [],
      });
      return;
    }

    if (options.signal) {
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    timer = setTimeout(() => {
      finish({
        ok: false,
        errorType: 'timeout',
        error: `Execution terminated after ${timeoutMs}ms timeout. Check for infinite loops or excessive recursion.`,
        durationMs: elapsed(),
        passedCount: 0,
        totalCount: testCases.length,
        results: [],
        logs: [],
      });
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent<unknown>) => {
      if (typeof event.data !== 'object' || event.data === null) {
        return;
      }
      const msg = event.data as Record<string, unknown>;
      if (msg.requestId !== requestId) return;
      if (!isValidResult(msg.result)) {
        finish({
          ok: false,
          errorType: 'runtime',
          error: 'Sandbox returned an invalid response payload.',
          durationMs: elapsed(),
          passedCount: 0,
          totalCount: testCases.length,
          results: [],
          logs: [],
        });
        return;
      }
      finish(msg.result);
    };

    worker.onerror = (event: ErrorEvent) => {
      finish({
        ok: false,
        errorType: 'runtime',
        error: event.message || 'Sandbox worker encountered an unexpected error.',
        durationMs: elapsed(),
        passedCount: 0,
        totalCount: testCases.length,
        results: [],
        logs: [],
      });
    };

    worker.postMessage({
      requestId,
      code,
      functionName,
      testCases,
      maxExecutionMs: Math.max(250, timeoutMs - 250),
    });
  });
}
