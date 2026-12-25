/// <reference lib="webworker" />

import {
  runJsInSandbox,
  type SandboxRunResult,
  type SandboxTestCase,
} from './jsInterpreter';

interface SandboxWorkerRequest {
  requestId: string;
  code: string;
  functionName: string;
  testCases: SandboxTestCase[];
  maxExecutionMs?: number;
}

interface SandboxWorkerResponse {
  requestId: string;
  result: SandboxRunResult;
}

function isValidRequest(data: unknown): data is SandboxWorkerRequest {
  if (typeof data !== 'object' || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.requestId === 'string' &&
    typeof obj.code === 'string' &&
    typeof obj.functionName === 'string' &&
    Array.isArray(obj.testCases)
  );
}

self.addEventListener('message', (event: MessageEvent<unknown>) => {
  if (!isValidRequest(event.data)) return;

  const { requestId, code, functionName, testCases, maxExecutionMs } = event.data;

  const result = runJsInSandbox(code, functionName, testCases, {
    maxExecutionMs: typeof maxExecutionMs === 'number' ? maxExecutionMs : 1_500,
  });

  const payload: SandboxWorkerResponse = {
    requestId,
    result,
  };

  self.postMessage(payload);
});
