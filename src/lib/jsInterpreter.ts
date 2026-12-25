import { parse } from 'acorn';

export type SandboxErrorType =
  | 'syntax'
  | 'runtime'
  | 'timeout'
  | 'security'
  | 'missing_function';

export interface SandboxTestCase {
  args: unknown[];
  expected: unknown;
}

export interface SandboxTestCaseResult {
  passed: boolean;
  input: string;
  expected: string;
  actual: string;
  durationMs: number;
  error?: string;
  errorType?: SandboxErrorType;
}

export interface SandboxRunResult {
  ok: boolean;
  errorType?: SandboxErrorType;
  error?: string;
  durationMs: number;
  passedCount: number;
  totalCount: number;
  results: SandboxTestCaseResult[];
  logs: string[];
}

export interface SandboxOptions {
  maxSteps?: number;
  maxCallDepth?: number;
  maxArrayLength?: number;
  maxExecutionMs?: number;
  maxLogs?: number;
}

interface EstreeNode {
  type: string;
  start?: number;
  end?: number;
  loc?: { start: { line: number; column: number } };
  [key: string]: unknown;
}

const DEFAULT_MAX_STEPS = 500_000;
const DEFAULT_MAX_CALL_DEPTH = 256;
const DEFAULT_MAX_ARRAY_LENGTH = 500_000;
const DEFAULT_MAX_EXECUTION_MS = 1_500;
const DEFAULT_MAX_LOGS = 50;
const MAX_LOG_CHARS = 500;

const RETURN_TAG = Symbol('sandbox_return');
const BREAK_TAG = Symbol('sandbox_break');
const CONTINUE_TAG = Symbol('sandbox_continue');
const TDZ_MARKER = Symbol('sandbox_tdz');
const SANDBOX_FN_BRAND = Symbol('sandbox_fn');
const CHAIN_SHORT_CIRCUIT = Symbol('sandbox_chain_short_circuit');
const MAX_STRING_REPEAT_LEN = 100_000;

interface ControlSignal {
  tag: typeof RETURN_TAG | typeof BREAK_TAG | typeof CONTINUE_TAG;
  value?: unknown;
}

function isControlSignal(val: unknown): val is ControlSignal {
  return (
    typeof val === 'object' &&
    val !== null &&
    'tag' in val &&
    ((val as ControlSignal).tag === RETURN_TAG ||
      (val as ControlSignal).tag === BREAK_TAG ||
      (val as ControlSignal).tag === CONTINUE_TAG)
  );
}

class SandboxSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SecurityError';
  }
}

class SandboxTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimeoutError';
  }
}

class SandboxUserThrow {
  readonly value: unknown;
  constructor(value: unknown) {
    this.value = value;
  }
}

// Host globals explicitly blocked when unresolved in user code
const BLOCKED_GLOBALS = new Set([
  'window',
  'self',
  'global',
  'globalThis',
  'document',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'cookie',
  'cookies',
  'parent',
  'top',
  'frames',
  'opener',
  'location',
  'history',
  'navigator',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'importScripts',
  'Worker',
  'SharedWorker',
  'ServiceWorker',
  'BroadcastChannel',
  'MessageChannel',
  'eval',
  'Function',
  'AsyncFunction',
  'GeneratorFunction',
  'Proxy',
  'Reflect',
  'process',
  'require',
  'module',
  'exports',
  'Buffer',
  'Deno',
  'Bun',
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'queueMicrotask',
]);

// Properties blocked on every object to prevent prototype escapes & pollution
const BLOCKED_PROPERTIES = new Set([
  '__proto__',
  'prototype',
  'constructor',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
  'caller',
  'callee',
  'arguments',
]);

const SAFE_MATH = Object.freeze({
  abs: Math.abs,
  acos: Math.acos,
  acosh: Math.acosh,
  asin: Math.asin,
  asinh: Math.asinh,
  atan: Math.atan,
  atan2: Math.atan2,
  atanh: Math.atanh,
  cbrt: Math.cbrt,
  ceil: Math.ceil,
  clz32: Math.clz32,
  cos: Math.cos,
  cosh: Math.cosh,
  exp: Math.exp,
  expm1: Math.expm1,
  floor: Math.floor,
  fround: Math.fround,
  hypot: Math.hypot,
  imul: Math.imul,
  log: Math.log,
  log1p: Math.log1p,
  log2: Math.log2,
  log10: Math.log10,
  max: Math.max,
  min: Math.min,
  pow: Math.pow,
  random: Math.random,
  round: Math.round,
  sign: Math.sign,
  sin: Math.sin,
  sinh: Math.sinh,
  sqrt: Math.sqrt,
  tan: Math.tan,
  tanh: Math.tanh,
  trunc: Math.trunc,
  E: Math.E,
  LN2: Math.LN2,
  LN10: Math.LN10,
  LOG2E: Math.LOG2E,
  LOG10E: Math.LOG10E,
  PI: Math.PI,
  SQRT1_2: Math.SQRT1_2,
  SQRT2: Math.SQRT2,
});

const SAFE_JSON = Object.freeze({
  parse: (text: string) => JSON.parse(String(text)),
  stringify: (value: unknown, replacer?: unknown, space?: string | number) => {
    void replacer;
    return JSON.stringify(value, undefined, space);
  },
});

class Scope {
  private readonly bindings = new Map<string, { value: unknown; isConst: boolean }>();
  readonly parent: Scope | null;
  readonly isFunctionScope: boolean;

  constructor(parent: Scope | null, isFunctionScope = false) {
    this.parent = parent;
    this.isFunctionScope = isFunctionScope;
  }

  define(name: string, value: unknown, isConst = false): void {
    this.bindings.set(name, { value, isConst });
  }

  hasOwn(name: string): boolean {
    return this.bindings.has(name);
  }

  getFunctionScope(): Scope {
    let curr: Scope = this;
    while (!curr.isFunctionScope && curr.parent) {
      curr = curr.parent;
    }
    return curr;
  }

  has(name: string): boolean {
    let curr: Scope | null = this;
    while (curr) {
      if (curr.bindings.has(name)) return true;
      curr = curr.parent;
    }
    return false;
  }

  get(name: string): unknown {
    let curr: Scope | null = this;
    while (curr) {
      const entry = curr.bindings.get(name);
      if (entry) {
        if (entry.value === TDZ_MARKER) {
          throw new ReferenceError(`Cannot access '${name}' before initialization`);
        }
        return entry.value;
      }
      curr = curr.parent;
    }
    if (BLOCKED_GLOBALS.has(name)) {
      throw new SandboxSecurityError(
        `Access to '${name}' is blocked in the isolated sandbox.`
      );
    }
    throw new ReferenceError(`${name} is not defined`);
  }

  set(name: string, value: unknown): void {
    let curr: Scope | null = this;
    while (curr) {
      const entry = curr.bindings.get(name);
      if (entry) {
        if (entry.value === TDZ_MARKER) {
          throw new ReferenceError(`Cannot access '${name}' before initialization`);
        }
        if (entry.isConst) {
          throw new TypeError(`Assignment to constant variable '${name}'.`);
        }
        entry.value = value;
        return;
      }
      curr = curr.parent;
    }
    if (BLOCKED_GLOBALS.has(name)) {
      throw new SandboxSecurityError(
        `Access to '${name}' is blocked in the isolated sandbox.`
      );
    }
    throw new ReferenceError(`${name} is not defined`);
  }
}

interface SandboxCallable {
  [SANDBOX_FN_BRAND]: true;
  name: string;
  call: (thisArg: unknown, args: unknown[]) => unknown;
}

function isSandboxCallable(val: unknown): val is SandboxCallable {
  return typeof val === 'object' && val !== null && SANDBOX_FN_BRAND in val;
}

interface SandboxConstructor {
  __sandboxCtor: string;
  construct: (args: unknown[]) => unknown;
  statics: Record<string, unknown>;
}

function isSandboxConstructor(val: unknown): val is SandboxConstructor {
  return typeof val === 'object' && val !== null && '__sandboxCtor' in val;
}

function deepCloneSafe<T>(value: T, seen = new WeakMap<object, unknown>()): T {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value as object)) return seen.get(value as object) as T;
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    seen.set(value, out);
    for (const item of value) out.push(deepCloneSafe(item, seen));
    return out as unknown as T;
  }
  if (value instanceof RegExp) return new RegExp(value.source, value.flags) as unknown as T;
  if (value instanceof Date) return new Date(value.getTime()) as unknown as T;
  if (value instanceof Map) {
    const out = new Map();
    seen.set(value, out);
    value.forEach((v, k) => out.set(deepCloneSafe(k, seen), deepCloneSafe(v, seen)));
    return out as unknown as T;
  }
  if (value instanceof Set) {
    const out = new Set();
    seen.set(value, out);
    value.forEach((v) => out.add(deepCloneSafe(v, seen)));
    return out as unknown as T;
  }
  const out: Record<string, unknown> = {};
  seen.set(value as object, out);
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (BLOCKED_PROPERTIES.has(key)) continue;
    out[key] = deepCloneSafe((value as Record<string, unknown>)[key], seen);
  }
  return out as T;
}

export function safeFormatValue(value: unknown, depth = 0, seen = new WeakSet<object>()): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return 'NaN';
    if (Object.is(value, -0)) return '-0';
    return String(value);
  }
  if (typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'function' || isSandboxCallable(value)) {
    const fnName = (value as { name?: string }).name || 'anonymous';
    return `[Function: ${fnName}]`;
  }
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (value instanceof RegExp) return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    if (depth > 6) return '[MaxDepth]';
    seen.add(value);
    if (Array.isArray(value)) {
      const items = value.map((v) => safeFormatValue(v, depth + 1, seen));
      return `[${items.join(',')}]`;
    }
    if (value instanceof Map) {
      const entries = Array.from(value.entries()).map(
        ([k, v]) => `${safeFormatValue(k, depth + 1, seen)} => ${safeFormatValue(v, depth + 1, seen)}`
      );
      return `Map(${value.size}) {${entries.join(', ')}}`;
    }
    if (value instanceof Set) {
      const items = Array.from(value.values()).map((v) => safeFormatValue(v, depth + 1, seen));
      return `Set(${value.size}) {${items.join(', ')}}`;
    }
    const keys = Object.keys(value as Record<string, unknown>);
    const pairs = keys.map(
      (k) => `${JSON.stringify(k)}:${safeFormatValue((value as Record<string, unknown>)[k], depth + 1, seen)}`
    );
    return `{${pairs.join(',')}}`;
  }
  return String(value);
}

export function deepEqual(a: unknown, b: unknown, seen = new WeakMap<object, WeakSet<object>>()): boolean {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)) {
    return true;
  }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (a instanceof RegExp && b instanceof RegExp) return a.source === b.source && a.flags === b.flags;

  let bSet = seen.get(a);
  if (bSet?.has(b)) return true;
  if (!bSet) {
    bSet = new WeakSet();
    seen.set(a, bSet);
  }
  bSet.add(b);

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i], seen)) return false;
    }
    return true;
  }
  if (a instanceof Map && b instanceof Map) {
    if (a.size !== b.size) return false;
    for (const [k, v] of a.entries()) {
      if (!b.has(k) || !deepEqual(v, b.get(k), seen)) return false;
    }
    return true;
  }
  if (a instanceof Set && b instanceof Set) {
    if (a.size !== b.size) return false;
    for (const v of a.values()) {
      if (!b.has(v)) return false;
    }
    return true;
  }

  const keysA = Object.keys(a as Record<string, unknown>);
  const keysB = Object.keys(b as Record<string, unknown>);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (
      !deepEqual(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
        seen
      )
    ) {
      return false;
    }
  }
  return true;
}

class Interpreter {
  private readonly maxSteps: number;
  private readonly maxCallDepth: number;
  private readonly maxArrayLength: number;
  private readonly maxLogs: number;
  private readonly deadlineMs: number;
  private steps = 0;
  private callDepth = 0;
  private safeConsole: unknown = null;
  readonly logs: string[] = [];
  readonly globalScope: Scope;

  constructor(options: SandboxOptions = {}) {
    this.maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
    this.maxCallDepth = options.maxCallDepth ?? DEFAULT_MAX_CALL_DEPTH;
    this.maxArrayLength = options.maxArrayLength ?? DEFAULT_MAX_ARRAY_LENGTH;
    this.maxLogs = options.maxLogs ?? DEFAULT_MAX_LOGS;
    this.deadlineMs = Date.now() + (options.maxExecutionMs ?? DEFAULT_MAX_EXECUTION_MS);
    this.globalScope = this.createGlobalScope();
  }

  private tick(): void {
    this.steps += 1;
    if (this.steps > this.maxSteps) {
      throw new SandboxTimeoutError(
        `Execution stopped: exceeded maximum step limit (${this.maxSteps.toLocaleString()} operations). Possible infinite loop.`
      );
    }
    if ((this.steps & 1023) === 0 && Date.now() > this.deadlineMs) {
      throw new SandboxTimeoutError('Execution timed out. Possible infinite loop.');
    }
  }

  private pushLog(prefix: string, args: unknown[]): void {
    if (this.logs.length >= this.maxLogs) return;
    const formatted = args
      .map((a) => (typeof a === 'string' ? a : safeFormatValue(a)))
      .join(' ');
    const line = prefix ? `${prefix}: ${formatted}` : formatted;
    this.logs.push(
      line.length > MAX_LOG_CHARS ? `${line.slice(0, MAX_LOG_CHARS)}…` : line
    );
  }

  private assertSafeProperty(prop: string): void {
    if (BLOCKED_PROPERTIES.has(prop)) {
      throw new SandboxSecurityError(
        `Access to property '${prop}' is blocked in the isolated sandbox.`
      );
    }
  }

  private toNativeCallback(val: unknown): (...args: unknown[]) => unknown {
    if (!isSandboxCallable(val)) {
      throw new TypeError(`${safeFormatValue(val)} is not a function`);
    }
    return (...args: unknown[]) => val.call(undefined, args);
  }

  private createGlobalScope(): Scope {
    const scope = new Scope(null, true);

    const makeSafeFn = (name: string, impl: (...args: unknown[]) => unknown): SandboxCallable => ({
      [SANDBOX_FN_BRAND]: true,
      name,
      call: (_thisArg, args) => impl(...args),
    });

    const arrayCtor: SandboxConstructor = {
      __sandboxCtor: 'Array',
      construct: (args: unknown[]) => {
        if (args.length === 1 && typeof args[0] === 'number') {
          const len = args[0];
          if (!Number.isInteger(len) || len < 0) {
            throw new RangeError('Invalid array length');
          }
          if (len > this.maxArrayLength) {
            throw new RangeError(`Array length exceeds sandbox limit (${this.maxArrayLength})`);
          }
          return new Array(len);
        }
        return [...args];
      },
      statics: {
        isArray: makeSafeFn('isArray', (x) => Array.isArray(x)),
        of: makeSafeFn('of', (...items) => [...items]),
        from: makeSafeFn('from', (iterable, mapFn) => {
          if (iterable !== null && iterable !== undefined && typeof iterable === 'object') {
            const maybeLen = (iterable as { length?: unknown }).length;
            if (typeof maybeLen === 'number' && maybeLen > this.maxArrayLength) {
              throw new RangeError(`Array length exceeds sandbox limit (${this.maxArrayLength})`);
            }
          } else if (typeof iterable === 'string' && iterable.length > this.maxArrayLength) {
            throw new RangeError(`Array length exceeds sandbox limit (${this.maxArrayLength})`);
          }
          const arr = Array.from(iterable as Iterable<unknown>);
          if (arr.length > this.maxArrayLength) {
            throw new RangeError(`Array length exceeds sandbox limit (${this.maxArrayLength})`);
          }
          if (mapFn === undefined) return arr;
          const cb = this.toNativeCallback(mapFn);
          return arr.map((v, i) => cb(v, i));
        }),
      },
    };

    const objectCtor: SandboxConstructor = {
      __sandboxCtor: 'Object',
      construct: (args: unknown[]) => {
        if (args.length === 0 || args[0] === null || args[0] === undefined) return {};
        return Object(args[0]);
      },
      statics: {
        keys: makeSafeFn('keys', (obj) => Object.keys(obj as object)),
        values: makeSafeFn('values', (obj) => Object.values(obj as object)),
        entries: makeSafeFn('entries', (obj) => Object.entries(obj as object)),
        fromEntries: makeSafeFn('fromEntries', (entries) => {
          const out: Record<string, unknown> = {};
          for (const entry of entries as Iterable<[PropertyKey, unknown]>) {
            const key = String(entry[0]);
            this.assertSafeProperty(key);
            out[key] = entry[1];
          }
          return out;
        }),
        assign: makeSafeFn('assign', (target, ...sources) => {
          if (target === null || target === undefined || typeof target !== 'object') {
            throw new TypeError('Cannot convert undefined or null to object');
          }
          for (const src of sources) {
            if (src === null || src === undefined || typeof src !== 'object') continue;
            for (const key of Object.keys(src as Record<string, unknown>)) {
              this.assertSafeProperty(key);
              (target as Record<string, unknown>)[key] = (src as Record<string, unknown>)[key];
            }
          }
          return target;
        }),
        is: makeSafeFn('is', (a, b) => Object.is(a, b)),
        hasOwn: makeSafeFn('hasOwn', (obj, key) => {
          const k = String(key);
          this.assertSafeProperty(k);
          return Object.prototype.hasOwnProperty.call(obj, k);
        }),
        freeze: makeSafeFn('freeze', (obj) => Object.freeze(obj)),
        isFrozen: makeSafeFn('isFrozen', (obj) => Object.isFrozen(obj)),
      },
    };

    const stringCtor: SandboxConstructor = {
      __sandboxCtor: 'String',
      construct: (args: unknown[]) => String(args[0] ?? ''),
      statics: {
        fromCharCode: makeSafeFn('fromCharCode', (...codes) =>
          String.fromCharCode(...(codes as number[]))
        ),
        fromCodePoint: makeSafeFn('fromCodePoint', (...codes) =>
          String.fromCodePoint(...(codes as number[]))
        ),
      },
    };

    const numberCtor: SandboxConstructor = {
      __sandboxCtor: 'Number',
      construct: (args: unknown[]) => (args.length ? Number(args[0]) : 0),
      statics: {
        isFinite: makeSafeFn('isFinite', (v) => Number.isFinite(v)),
        isInteger: makeSafeFn('isInteger', (v) => Number.isInteger(v)),
        isNaN: makeSafeFn('isNaN', (v) => Number.isNaN(v)),
        isSafeInteger: makeSafeFn('isSafeInteger', (v) => Number.isSafeInteger(v)),
        parseFloat: makeSafeFn('parseFloat', (v) => Number.parseFloat(String(v))),
        parseInt: makeSafeFn('parseInt', (v, r) => Number.parseInt(String(v), r as number)),
        MAX_SAFE_INTEGER: Number.MAX_SAFE_INTEGER,
        MIN_SAFE_INTEGER: Number.MIN_SAFE_INTEGER,
        MAX_VALUE: Number.MAX_VALUE,
        MIN_VALUE: Number.MIN_VALUE,
        EPSILON: Number.EPSILON,
        POSITIVE_INFINITY: Number.POSITIVE_INFINITY,
        NEGATIVE_INFINITY: Number.NEGATIVE_INFINITY,
        NaN: Number.NaN,
      },
    };

    const booleanCtor: SandboxConstructor = {
      __sandboxCtor: 'Boolean',
      construct: (args: unknown[]) => Boolean(args[0]),
      statics: {},
    };

    const mapCtor: SandboxConstructor = {
      __sandboxCtor: 'Map',
      construct: (args: unknown[]) => new Map(args[0] as Iterable<[unknown, unknown]> | undefined),
      statics: {},
    };

    const setCtor: SandboxConstructor = {
      __sandboxCtor: 'Set',
      construct: (args: unknown[]) => new Set(args[0] as Iterable<unknown> | undefined),
      statics: {},
    };

    const regExpCtor: SandboxConstructor = {
      __sandboxCtor: 'RegExp',
      construct: (args: unknown[]) => new RegExp(args[0] as string, args[1] as string | undefined),
      statics: {},
    };

    const dateCtor: SandboxConstructor = {
      __sandboxCtor: 'Date',
      construct: (args: unknown[]) =>
        args.length === 0 ? new Date() : new Date(args[0] as string | number),
      statics: {
        now: makeSafeFn('now', () => Date.now()),
        parse: makeSafeFn('parse', (s) => Date.parse(String(s))),
      },
    };

    const makeErrorCtor = (name: string, Ctor: ErrorConstructor): SandboxConstructor => ({
      __sandboxCtor: name,
      construct: (args: unknown[]) => new Ctor(args[0] !== undefined ? String(args[0]) : undefined),
      statics: {},
    });

    const safeConsole = Object.freeze({
      log: makeSafeFn('log', (...args) => this.pushLog('', args)),
      info: makeSafeFn('info', (...args) => this.pushLog('info', args)),
      warn: makeSafeFn('warn', (...args) => this.pushLog('warn', args)),
      error: makeSafeFn('error', (...args) => this.pushLog('error', args)),
    });

    this.safeConsole = safeConsole;
    scope.define('undefined', undefined, true);
    scope.define('NaN', Number.NaN, true);
    scope.define('Infinity', Number.POSITIVE_INFINITY, true);
    scope.define('Math', SAFE_MATH, true);
    scope.define('JSON', SAFE_JSON, true);
    scope.define('Array', arrayCtor, true);
    scope.define('Object', objectCtor, true);
    scope.define('String', stringCtor, true);
    scope.define('Number', numberCtor, true);
    scope.define('Boolean', booleanCtor, true);
    scope.define('Map', mapCtor, true);
    scope.define('Set', setCtor, true);
    scope.define('RegExp', regExpCtor, true);
    scope.define('Date', dateCtor, true);
    scope.define('Error', makeErrorCtor('Error', Error), true);
    scope.define('TypeError', makeErrorCtor('TypeError', TypeError), true);
    scope.define('RangeError', makeErrorCtor('RangeError', RangeError), true);
    scope.define('SyntaxError', makeErrorCtor('SyntaxError', SyntaxError), true);
    scope.define('ReferenceError', makeErrorCtor('ReferenceError', ReferenceError), true);
    scope.define('parseInt', makeSafeFn('parseInt', (v, r) => parseInt(String(v), r as number)), true);
    scope.define('parseFloat', makeSafeFn('parseFloat', (v) => parseFloat(String(v))), true);
    scope.define('isNaN', makeSafeFn('isNaN', (v) => isNaN(v as number)), true);
    scope.define('isFinite', makeSafeFn('isFinite', (v) => isFinite(v as number)), true);
    scope.define('encodeURIComponent', makeSafeFn('encodeURIComponent', (v) => encodeURIComponent(String(v))), true);
    scope.define('decodeURIComponent', makeSafeFn('decodeURIComponent', (v) => decodeURIComponent(String(v))), true);
    scope.define('console', safeConsole, true);

    return scope;
  }

  private createUserFunction(node: EstreeNode, closure: Scope, forcedName?: string): SandboxCallable {
    const params = node.params as EstreeNode[];
    const body = node.body as EstreeNode;
    const isArrow = node.type === 'ArrowFunctionExpression';
    const isExpressionBody = Boolean(node.expression);
    const name = forcedName || ((node.id as EstreeNode | null)?.name as string) || 'anonymous';

    const fn: SandboxCallable = {
      [SANDBOX_FN_BRAND]: true,
      name,
      call: (_thisArg: unknown, args: unknown[]) => {
        if (this.callDepth >= this.maxCallDepth) {
          throw new RangeError('Maximum call stack size exceeded');
        }
        this.callDepth += 1;
        const fnScope = new Scope(closure, true);
        if (!isArrow && node.id && (node.id as EstreeNode).name) {
          const idName = (node.id as EstreeNode).name as string;
          if (!fnScope.hasOwn(idName)) fnScope.define(idName, fn, true);
        }
        try {
          for (let i = 0; i < params.length; i++) {
            const p = params[i];
            if (p.type === 'RestElement') {
              this.bindPattern(p.argument as EstreeNode, args.slice(i), fnScope, 'let', true);
              break;
            }
            if (p.type === 'AssignmentPattern') {
              const val = args[i] === undefined ? this.evalNode(p.right as EstreeNode, fnScope) : args[i];
              this.bindPattern(p.left as EstreeNode, val, fnScope, 'let', true);
            } else {
              this.bindPattern(p, args[i], fnScope, 'let', true);
            }
          }

          if (isExpressionBody) {
            return this.evalNode(body, fnScope);
          }
          this.hoistDeclarations(body.body as EstreeNode[], fnScope);
          const result = this.evalBlockBody(body.body as EstreeNode[], fnScope);
          if (isControlSignal(result) && result.tag === RETURN_TAG) {
            return result.value;
          }
          return undefined;
        } finally {
          this.callDepth -= 1;
        }
      },
    };
    return fn;
  }

  private hoistDeclarations(stmts: EstreeNode[], scope: Scope): void {
    const fnScope = scope.getFunctionScope();
    for (const stmt of stmts) {
      if (stmt.type === 'FunctionDeclaration') {
        const id = stmt.id as EstreeNode | null;
        if (id && typeof id.name === 'string') {
          scope.define(id.name, this.createUserFunction(stmt, scope, id.name), false);
        }
      } else if (stmt.type === 'VariableDeclaration') {
        if (stmt.kind === 'var') {
          for (const decl of stmt.declarations as EstreeNode[]) {
            for (const name of this.extractPatternNames(decl.id as EstreeNode)) {
              if (!fnScope.hasOwn(name)) fnScope.define(name, undefined, false);
            }
          }
        } else {
          for (const decl of stmt.declarations as EstreeNode[]) {
            for (const name of this.extractPatternNames(decl.id as EstreeNode)) {
              if (!scope.hasOwn(name)) scope.define(name, TDZ_MARKER, stmt.kind === 'const');
            }
          }
        }
      }
    }
    const hoistNestedVars = (node: EstreeNode | null | undefined): void => {
      if (!node || typeof node !== 'object') return;
      if (
        node.type === 'FunctionDeclaration' ||
        node.type === 'FunctionExpression' ||
        node.type === 'ArrowFunctionExpression'
      ) {
        return;
      }
      if (node.type === 'VariableDeclaration' && node.kind === 'var') {
        for (const decl of node.declarations as EstreeNode[]) {
          for (const name of this.extractPatternNames(decl.id as EstreeNode)) {
            if (!fnScope.hasOwn(name)) fnScope.define(name, undefined, false);
          }
        }
        return;
      }
      for (const val of Object.values(node)) {
        if (Array.isArray(val)) {
          for (const item of val) {
            if (item && typeof item === 'object' && 'type' in item) {
              hoistNestedVars(item as EstreeNode);
            }
          }
        } else if (val && typeof val === 'object' && 'type' in val) {
          hoistNestedVars(val as EstreeNode);
        }
      }
    };
    for (const stmt of stmts) {
      if (stmt.type !== 'VariableDeclaration' && stmt.type !== 'FunctionDeclaration') {
        hoistNestedVars(stmt);
      }
    }
  }

  private extractPatternNames(pattern: EstreeNode): string[] {
    switch (pattern.type) {
      case 'Identifier':
        return [pattern.name as string];
      case 'AssignmentPattern':
        return this.extractPatternNames(pattern.left as EstreeNode);
      case 'RestElement':
        return this.extractPatternNames(pattern.argument as EstreeNode);
      case 'ArrayPattern':
        return (pattern.elements as Array<EstreeNode | null>).flatMap((el) =>
          el ? this.extractPatternNames(el) : []
        );
      case 'ObjectPattern':
        return (pattern.properties as EstreeNode[]).flatMap((prop) =>
          prop.type === 'RestElement'
            ? this.extractPatternNames(prop.argument as EstreeNode)
            : this.extractPatternNames(prop.value as EstreeNode)
        );
      default:
        return [];
    }
  }

  private bindPattern(
    pattern: EstreeNode,
    value: unknown,
    scope: Scope,
    kind: 'var' | 'let' | 'const',
    isInitDefine: boolean
  ): void {
    const assignName = (name: string, val: unknown) => {
      if (isInitDefine) {
        if (kind === 'var') {
          scope.getFunctionScope().define(name, val, false);
        } else {
          scope.define(name, val, kind === 'const');
        }
      } else {
        scope.set(name, val);
      }
    };

    switch (pattern.type) {
      case 'Identifier':
        assignName(pattern.name as string, value);
        return;
      case 'AssignmentPattern': {
        const nextVal = value === undefined ? this.evalNode(pattern.right as EstreeNode, scope) : value;
        this.bindPattern(pattern.left as EstreeNode, nextVal, scope, kind, isInitDefine);
        return;
      }
      case 'ArrayPattern': {
        if (value === null || value === undefined || !(Symbol.iterator in Object(value))) {
          throw new TypeError(`${safeFormatValue(value)} is not iterable`);
        }
        const items = Array.from(value as Iterable<unknown>);
        const elements = pattern.elements as Array<EstreeNode | null>;
        for (let i = 0; i < elements.length; i++) {
          const el = elements[i];
          if (!el) continue;
          if (el.type === 'RestElement') {
            this.bindPattern(el.argument as EstreeNode, items.slice(i), scope, kind, isInitDefine);
            break;
          }
          this.bindPattern(el, items[i], scope, kind, isInitDefine);
        }
        return;
      }
      case 'ObjectPattern': {
        if (value === null || value === undefined) {
          throw new TypeError(`Cannot destructure property from ${safeFormatValue(value)}`);
        }
        const src = value as Record<string, unknown>;
        const usedKeys = new Set<string>();
        for (const prop of pattern.properties as EstreeNode[]) {
          if (prop.type === 'RestElement') {
            const rest: Record<string, unknown> = {};
            for (const key of Object.keys(src)) {
              if (!usedKeys.has(key) && !BLOCKED_PROPERTIES.has(key)) {
                rest[key] = src[key];
              }
            }
            this.bindPattern(prop.argument as EstreeNode, rest, scope, kind, isInitDefine);
          } else {
            const key = prop.computed
              ? String(this.evalNode(prop.key as EstreeNode, scope))
              : ((prop.key as EstreeNode).type === 'Identifier'
                  ? ((prop.key as EstreeNode).name as string)
                  : String((prop.key as EstreeNode).value));
            this.assertSafeProperty(key);
            usedKeys.add(key);
            this.bindPattern(prop.value as EstreeNode, src[key], scope, kind, isInitDefine);
          }
        }
        return;
      }
      case 'MemberExpression':
        this.assignMember(pattern, value, scope);
        return;
      default:
        throw new Error(`Unsupported assignment target: ${pattern.type}`);
    }
  }

  private getMemberTargetAndKey(node: EstreeNode, scope: Scope): { obj: unknown; key: string; optional: boolean } {
    const obj = this.evalNode(node.object as EstreeNode, scope);
    const optional = Boolean(node.optional);
    if (optional && (obj === null || obj === undefined)) {
      return { obj, key: '', optional: true };
    }
    const key = node.computed
      ? String(this.evalNode(node.property as EstreeNode, scope))
      : ((node.property as EstreeNode).name as string);
    this.assertSafeProperty(key);
    return { obj, key, optional };
  }

  private readMember(obj: unknown, key: string): unknown {
    this.assertSafeProperty(key);
    if (obj === null || obj === undefined) {
      throw new TypeError(`Cannot read properties of ${String(obj)} (reading '${key}')`);
    }
    if (isSandboxConstructor(obj)) {
      return obj.statics[key];
    }
    if (isSandboxCallable(obj)) {
      if (key === 'name') return obj.name;
      if (key === 'call') {
        return {
          [SANDBOX_FN_BRAND]: true,
          name: 'call',
          call: (_t: unknown, args: unknown[]) => obj.call(args[0], args.slice(1)),
        } as SandboxCallable;
      }
      if (key === 'apply') {
        return {
          [SANDBOX_FN_BRAND]: true,
          name: 'apply',
          call: (_t: unknown, args: unknown[]) =>
            obj.call(args[0], Array.isArray(args[1]) ? args[1] : []),
        } as SandboxCallable;
      }
      return undefined;
    }

    if (obj === SAFE_MATH) {
      if (!Object.prototype.hasOwnProperty.call(SAFE_MATH, key)) return undefined;
      const val = (SAFE_MATH as Record<string, unknown>)[key];
      return typeof val === 'function'
        ? this.wrapMethod(obj, key, val as (...args: unknown[]) => unknown)
        : val;
    }
    if (obj === SAFE_JSON) {
      if (!Object.prototype.hasOwnProperty.call(SAFE_JSON, key)) return undefined;
      const val = (SAFE_JSON as Record<string, unknown>)[key];
      return typeof val === 'function'
        ? this.wrapMethod(obj, key, val as (...args: unknown[]) => unknown)
        : val;
    }
    if (
      typeof obj === 'object' &&
      !Array.isArray(obj) &&
      !(obj instanceof Map) &&
      !(obj instanceof Set) &&
      !(obj instanceof RegExp) &&
      !(obj instanceof Date) &&
      !(obj instanceof Error)
    ) {
      if (key === 'hasOwnProperty') {
        return {
          [SANDBOX_FN_BRAND]: true,
          name: 'hasOwnProperty',
          call: (_t: unknown, args: unknown[]) => {
            const k = String(args[0]);
            this.assertSafeProperty(k);
            return Object.prototype.hasOwnProperty.call(obj, k);
          },
        } as SandboxCallable;
      }
      if (key === 'toString') {
        return {
          [SANDBOX_FN_BRAND]: true,
          name: 'toString',
          call: () => safeFormatValue(obj),
        } as SandboxCallable;
      }
    }

    const value = (obj as Record<string, unknown>)[key];
    if (typeof value === 'function') {
      return this.wrapMethod(obj, key, value as (...args: unknown[]) => unknown);
    }
    return value;
  }

  private wrapMethod(receiver: unknown, key: string, nativeFn: (...args: unknown[]) => unknown): SandboxCallable {
    const unwrapArgs = (args: unknown[]): unknown[] =>
      args.map((a) => (isSandboxCallable(a) ? this.toNativeCallback(a) : a));

    return {
      [SANDBOX_FN_BRAND]: true,
      name: key,
      call: (_thisArg: unknown, args: unknown[]) => {
        if (Array.isArray(receiver)) {
          if (key === 'push' || key === 'unshift') {
            if (receiver.length + args.length > this.maxArrayLength) {
              throw new RangeError(`Array length exceeds sandbox limit (${this.maxArrayLength})`);
            }
            return nativeFn.apply(receiver, args);
          }
          if (key === 'splice') {
            const insertCount = Math.max(0, args.length - 2);
            if (receiver.length + insertCount > this.maxArrayLength) {
              throw new RangeError(`Array length exceeds sandbox limit (${this.maxArrayLength})`);
            }
            return nativeFn.apply(receiver, args);
          }
          if (key === 'concat') {
            let projected = receiver.length;
            for (const a of args) {
              projected += Array.isArray(a) ? a.length : 1;
              if (projected > this.maxArrayLength) {
                throw new RangeError(`Array length exceeds sandbox limit (${this.maxArrayLength})`);
              }
            }
            return nativeFn.apply(receiver, args);
          }
          if (
            key === 'map' ||
            key === 'filter' ||
            key === 'forEach' ||
            key === 'some' ||
            key === 'every' ||
            key === 'find' ||
            key === 'findIndex' ||
            key === 'flatMap'
          ) {
            const cb = this.toNativeCallback(args[0]);
            return nativeFn.call(receiver, (v: unknown, i: number, arr: unknown[]) => cb(v, i, arr));
          }
          if (key === 'reduce' || key === 'reduceRight') {
            const cb = this.toNativeCallback(args[0]);
            if (args.length > 1) {
              return nativeFn.call(
                receiver,
                (acc: unknown, v: unknown, i: number, arr: unknown[]) => cb(acc, v, i, arr),
                args[1]
              );
            }
            return nativeFn.call(
              receiver,
              (acc: unknown, v: unknown, i: number, arr: unknown[]) => cb(acc, v, i, arr)
            );
          }
          if (key === 'sort' || key === 'toSorted') {
            if (args[0] === undefined) return nativeFn.call(receiver);
            const cmp = this.toNativeCallback(args[0]);
            return nativeFn.call(receiver, (a: unknown, b: unknown) => Number(cmp(a, b)));
          }
        }

        if (typeof receiver === 'string' && key === 'repeat') {
          const count = Number(args[0]);
          if (Number.isFinite(count) && count > 0 && receiver.length * count > MAX_STRING_REPEAT_LEN) {
            throw new RangeError(`Repeated string exceeds sandbox limit (${MAX_STRING_REPEAT_LEN} chars)`);
          }
          return nativeFn.apply(receiver, args);
        }

        if (typeof receiver === 'string' && (key === 'replace' || key === 'replaceAll')) {
          if (isSandboxCallable(args[1])) {
            const cb = this.toNativeCallback(args[1]);
            return nativeFn.call(receiver, args[0], (...mArgs: unknown[]) => cb(...mArgs));
          }
        }

        if (receiver instanceof Map && key === 'forEach') {
          const cb = this.toNativeCallback(args[0]);
          return receiver.forEach((v, k) => cb(v, k, receiver));
        }

        if (receiver instanceof Set && key === 'forEach') {
          const cb = this.toNativeCallback(args[0]);
          return receiver.forEach((v, v2) => cb(v, v2, receiver));
        }

        if (receiver === SAFE_MATH || receiver === SAFE_JSON) {
          return nativeFn.apply(receiver, unwrapArgs(args));
        }

        if (
          typeof receiver === 'string' ||
          typeof receiver === 'number' ||
          typeof receiver === 'boolean' ||
          Array.isArray(receiver) ||
          receiver instanceof Map ||
          receiver instanceof Set ||
          receiver instanceof RegExp ||
          receiver instanceof Date ||
          receiver instanceof Error ||
          (typeof receiver === 'object' && receiver !== null && Symbol.iterator in receiver)
        ) {
          return nativeFn.apply(receiver, unwrapArgs(args));
        }

        throw new SandboxSecurityError(`Calling method '${key}' on this value is not allowed.`);
      },
    };
  }

  private assignMember(node: EstreeNode, value: unknown, scope: Scope): void {
    const { obj, key } = this.getMemberTargetAndKey(node, scope);
    if (obj === null || obj === undefined || typeof obj !== 'object') {
      throw new TypeError(`Cannot set properties of ${String(obj)} (setting '${key}')`);
    }
    this.assertSafeProperty(key);
    if (Array.isArray(obj) && key === 'length') {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0 || n > this.maxArrayLength) {
        throw new RangeError('Invalid array length');
      }
    }
    if (obj === SAFE_MATH || obj === SAFE_JSON || isSandboxConstructor(obj)) {
      throw new SandboxSecurityError(`Cannot modify built-in object property '${key}'.`);
    }
    (obj as Record<string, unknown>)[key] = value;
  }

  private evalBlockBody(stmts: EstreeNode[], scope: Scope): unknown {
    let last: unknown = undefined;
    for (const stmt of stmts) {
      const res = this.evalNode(stmt, scope);
      if (isControlSignal(res)) return res;
      last = res;
    }
    return last;
  }

  private evalCallArgs(argNodes: EstreeNode[], scope: Scope): unknown[] {
    const args: unknown[] = [];
    for (const arg of argNodes) {
      if (arg.type === 'SpreadElement') {
        const iter = this.evalNode(arg.argument as EstreeNode, scope);
        if (iter === null || iter === undefined || !(Symbol.iterator in Object(iter))) {
          throw new TypeError(`${safeFormatValue(iter)} is not iterable`);
        }
        const spread = Array.from(iter as Iterable<unknown>);
        if (args.length + spread.length > this.maxArrayLength) {
          throw new RangeError('Too many arguments');
        }
        args.push(...spread);
      } else {
        args.push(this.evalNode(arg, scope));
      }
    }
    return args;
  }

  private evalNode(node: EstreeNode, scope: Scope): unknown {
    this.tick();

    switch (node.type) {
      case 'Program': {
        const body = node.body as EstreeNode[];
        this.hoistDeclarations(body, scope);
        return this.evalBlockBody(body, scope);
      }

      case 'EmptyStatement':
        return undefined;

      case 'BlockStatement': {
        const blockScope = new Scope(scope, false);
        const body = node.body as EstreeNode[];
        this.hoistDeclarations(body, blockScope);
        return this.evalBlockBody(body, blockScope);
      }

      case 'ExpressionStatement':
        return this.evalNode(node.expression as EstreeNode, scope);

      case 'Literal': {
        if (node.regex) {
          const rx = node.regex as { pattern: string; flags: string };
          return new RegExp(rx.pattern, rx.flags);
        }
        return node.value;
      }

      case 'Identifier':
        return scope.get(node.name as string);

      case 'VariableDeclaration': {
        const kind = node.kind as 'var' | 'let' | 'const';
        for (const decl of node.declarations as EstreeNode[]) {
          const init = decl.init ? this.evalNode(decl.init as EstreeNode, scope) : undefined;
          this.bindPattern(decl.id as EstreeNode, init, scope, kind, true);
        }
        return undefined;
      }

      case 'FunctionDeclaration': {
        const id = node.id as EstreeNode | null;
        if (id && typeof id.name === 'string' && !scope.hasOwn(id.name)) {
          scope.define(id.name, this.createUserFunction(node, scope, id.name), false);
        }
        return undefined;
      }

      case 'FunctionExpression':
      case 'ArrowFunctionExpression':
        return this.createUserFunction(node, scope);

      case 'ReturnStatement': {
        const value = node.argument ? this.evalNode(node.argument as EstreeNode, scope) : undefined;
        return { tag: RETURN_TAG, value } satisfies ControlSignal;
      }

      case 'BreakStatement':
        return { tag: BREAK_TAG } satisfies ControlSignal;

      case 'ContinueStatement':
        return { tag: CONTINUE_TAG } satisfies ControlSignal;

      case 'IfStatement': {
        const cond = this.evalNode(node.test as EstreeNode, scope);
        if (cond) return this.evalNode(node.consequent as EstreeNode, scope);
        if (node.alternate) return this.evalNode(node.alternate as EstreeNode, scope);
        return undefined;
      }

      case 'ConditionalExpression': {
        return this.evalNode(node.test as EstreeNode, scope)
          ? this.evalNode(node.consequent as EstreeNode, scope)
          : this.evalNode(node.alternate as EstreeNode, scope);
      }

      case 'ForStatement': {
        const loopScope = new Scope(scope, false);
        const init = node.init as EstreeNode | null;
        const lexicalLoopVars: Array<{ name: string; isConst: boolean }> = [];
        if (init) {
          if (init.type === 'VariableDeclaration' && init.kind !== 'var') {
            const isConst = init.kind === 'const';
            for (const decl of init.declarations as EstreeNode[]) {
              for (const n of this.extractPatternNames(decl.id as EstreeNode)) {
                loopScope.define(n, TDZ_MARKER, isConst);
                lexicalLoopVars.push({ name: n, isConst });
              }
            }
          }
          this.evalNode(init, loopScope);
        }
        const cloneIterScope = (): Scope => {
          if (lexicalLoopVars.length === 0) return loopScope;
          const iterScope = new Scope(loopScope, false);
          for (const v of lexicalLoopVars) {
            iterScope.define(v.name, loopScope.get(v.name), v.isConst);
          }
          return iterScope;
        };
        const syncBackIterScope = (iterScope: Scope): void => {
          if (iterScope === loopScope) return;
          for (const v of lexicalLoopVars) {
            if (!v.isConst) {
              loopScope.set(v.name, iterScope.get(v.name));
            }
          }
        };
        while (true) {
          this.tick();
          const iterScope = cloneIterScope();
          if (node.test && !this.evalNode(node.test as EstreeNode, iterScope)) break;
          const res = this.evalNode(node.body as EstreeNode, iterScope);
          syncBackIterScope(iterScope);
          if (isControlSignal(res)) {
            if (res.tag === RETURN_TAG) return res;
            if (res.tag === BREAK_TAG) break;
          }
          if (node.update) this.evalNode(node.update as EstreeNode, loopScope);
        }
        return undefined;
      }

      case 'ForOfStatement': {
        const right = this.evalNode(node.right as EstreeNode, scope);
        if (right === null || right === undefined || !(Symbol.iterator in Object(right))) {
          throw new TypeError(`${safeFormatValue(right)} is not iterable`);
        }
        const left = node.left as EstreeNode;
        for (const item of right as Iterable<unknown>) {
          this.tick();
          const iterScope = new Scope(scope, false);
          if (left.type === 'VariableDeclaration') {
            const decl = (left.declarations as EstreeNode[])[0];
            this.bindPattern(
              decl.id as EstreeNode,
              item,
              iterScope,
              left.kind as 'var' | 'let' | 'const',
              true
            );
          } else {
            this.bindPattern(left, item, scope, 'let', false);
          }
          const res = this.evalNode(node.body as EstreeNode, iterScope);
          if (isControlSignal(res)) {
            if (res.tag === RETURN_TAG) return res;
            if (res.tag === BREAK_TAG) break;
          }
        }
        return undefined;
      }

      case 'ForInStatement': {
        const right = this.evalNode(node.right as EstreeNode, scope);
        if (right === null || right === undefined) return undefined;
        const keys = Object.keys(right as object);
        const left = node.left as EstreeNode;
        for (const key of keys) {
          this.tick();
          if (BLOCKED_PROPERTIES.has(key)) continue;
          const iterScope = new Scope(scope, false);
          if (left.type === 'VariableDeclaration') {
            const decl = (left.declarations as EstreeNode[])[0];
            this.bindPattern(
              decl.id as EstreeNode,
              key,
              iterScope,
              left.kind as 'var' | 'let' | 'const',
              true
            );
          } else {
            this.bindPattern(left, key, scope, 'let', false);
          }
          const res = this.evalNode(node.body as EstreeNode, iterScope);
          if (isControlSignal(res)) {
            if (res.tag === RETURN_TAG) return res;
            if (res.tag === BREAK_TAG) break;
          }
        }
        return undefined;
      }

      case 'WhileStatement': {
        while (this.evalNode(node.test as EstreeNode, scope)) {
          this.tick();
          const res = this.evalNode(node.body as EstreeNode, scope);
          if (isControlSignal(res)) {
            if (res.tag === RETURN_TAG) return res;
            if (res.tag === BREAK_TAG) break;
          }
        }
        return undefined;
      }

      case 'DoWhileStatement': {
        do {
          this.tick();
          const res = this.evalNode(node.body as EstreeNode, scope);
          if (isControlSignal(res)) {
            if (res.tag === RETURN_TAG) return res;
            if (res.tag === BREAK_TAG) break;
          }
        } while (this.evalNode(node.test as EstreeNode, scope));
        return undefined;
      }

      case 'SwitchStatement': {
        const disc = this.evalNode(node.discriminant as EstreeNode, scope);
        const switchScope = new Scope(scope, false);
        const cases = node.cases as EstreeNode[];
        let matched = false;
        let defaultIdx = -1;
        for (let i = 0; i < cases.length; i++) {
          const c = cases[i];
          if (c.test === null) {
            defaultIdx = i;
            if (!matched) continue;
          } else if (!matched && this.evalNode(c.test as EstreeNode, switchScope) === disc) {
            matched = true;
          }
          if (matched) {
            const res = this.evalBlockBody(c.consequent as EstreeNode[], switchScope);
            if (isControlSignal(res)) {
              if (res.tag === BREAK_TAG) return undefined;
              return res;
            }
          }
        }
        if (!matched && defaultIdx >= 0) {
          for (let i = defaultIdx; i < cases.length; i++) {
            const res = this.evalBlockBody(cases[i].consequent as EstreeNode[], switchScope);
            if (isControlSignal(res)) {
              if (res.tag === BREAK_TAG) return undefined;
              return res;
            }
          }
        }
        return undefined;
      }

      case 'ThrowStatement': {
        const val = this.evalNode(node.argument as EstreeNode, scope);
        throw new SandboxUserThrow(val);
      }

      case 'TryStatement': {
        let pendingSignal: unknown = undefined;
        let pendingError: unknown = undefined;
        let hasPendingError = false;
        try {
          const res = this.evalNode(node.block as EstreeNode, scope);
          if (isControlSignal(res)) pendingSignal = res;
        } catch (err) {
          // Never allow user try/catch to swallow sandbox security or timeout stops
          if (err instanceof SandboxSecurityError || err instanceof SandboxTimeoutError) {
            throw err;
          }
          if (node.handler) {
            const handler = node.handler as EstreeNode;
            const catchScope = new Scope(scope, false);
            if (handler.param) {
              const thrown = err instanceof SandboxUserThrow ? err.value : err;
              this.bindPattern(handler.param as EstreeNode, thrown, catchScope, 'let', true);
            }
            const res = this.evalNode(handler.body as EstreeNode, catchScope);
            if (isControlSignal(res)) pendingSignal = res;
          } else {
            pendingError = err;
            hasPendingError = true;
          }
        } finally {
          if (node.finalizer) {
            const finRes = this.evalNode(node.finalizer as EstreeNode, scope);
            if (isControlSignal(finRes)) {
              pendingSignal = finRes;
              hasPendingError = false;
            }
          }
        }
        if (hasPendingError) throw pendingError;
        return pendingSignal;
      }

      case 'ArrayExpression': {
        const out: unknown[] = [];
        for (const el of node.elements as Array<EstreeNode | null>) {
          if (!el) {
            out.push(undefined);
            continue;
          }
          if (el.type === 'SpreadElement') {
            const iter = this.evalNode(el.argument as EstreeNode, scope);
            if (iter === null || iter === undefined || !(Symbol.iterator in Object(iter))) {
              throw new TypeError(`${safeFormatValue(iter)} is not iterable`);
            }
            const items = Array.from(iter as Iterable<unknown>);
            if (out.length + items.length > this.maxArrayLength) {
              throw new RangeError(`Array length exceeds sandbox limit (${this.maxArrayLength})`);
            }
            out.push(...items);
          } else {
            out.push(this.evalNode(el, scope));
          }
        }
        return out;
      }

      case 'ObjectExpression': {
        const out: Record<string, unknown> = {};
        for (const prop of node.properties as EstreeNode[]) {
          if (prop.type === 'SpreadElement') {
            const src = this.evalNode(prop.argument as EstreeNode, scope);
            if (src && typeof src === 'object') {
              for (const k of Object.keys(src as Record<string, unknown>)) {
                this.assertSafeProperty(k);
                out[k] = (src as Record<string, unknown>)[k];
              }
            }
          } else {
            const key = prop.computed
              ? String(this.evalNode(prop.key as EstreeNode, scope))
              : ((prop.key as EstreeNode).type === 'Identifier'
                  ? ((prop.key as EstreeNode).name as string)
                  : String((prop.key as EstreeNode).value));
            this.assertSafeProperty(key);
            out[key] = this.evalNode(prop.value as EstreeNode, scope);
          }
        }
        return out;
      }

      case 'MemberExpression': {
        const { obj, key, optional } = this.getMemberTargetAndKey(node, scope);
        if (obj === CHAIN_SHORT_CIRCUIT) return CHAIN_SHORT_CIRCUIT;
        if (optional && (obj === null || obj === undefined)) return CHAIN_SHORT_CIRCUIT;
        return this.readMember(obj, key);
      }

      case 'ChainExpression': {
        const res = this.evalNode(node.expression as EstreeNode, scope);
        return res === CHAIN_SHORT_CIRCUIT ? undefined : res;
      }

      case 'CallExpression': {
        const calleeNode = node.callee as EstreeNode;
        const optional = Boolean(node.optional);
        let thisArg: unknown = undefined;
        let callee: unknown;

        if (calleeNode.type === 'MemberExpression') {
          const info = this.getMemberTargetAndKey(calleeNode, scope);
          if (info.obj === CHAIN_SHORT_CIRCUIT) return CHAIN_SHORT_CIRCUIT;
          if (info.optional && (info.obj === null || info.obj === undefined)) {
            return CHAIN_SHORT_CIRCUIT;
          }
          thisArg = info.obj;
          callee = this.readMember(info.obj, info.key);
        } else {
          callee = this.evalNode(calleeNode, scope);
        }

        if (callee === CHAIN_SHORT_CIRCUIT) return CHAIN_SHORT_CIRCUIT;
        if (optional && (callee === null || callee === undefined)) return CHAIN_SHORT_CIRCUIT;
        const args = this.evalCallArgs(node.arguments as EstreeNode[], scope);

        if (isSandboxConstructor(callee)) {
          return callee.construct(args);
        }
        if (!isSandboxCallable(callee)) {
          throw new TypeError(`${safeFormatValue(callee)} is not a function`);
        }
        return callee.call(thisArg, args);
      }

      case 'NewExpression': {
        const callee = this.evalNode(node.callee as EstreeNode, scope);
        const args = this.evalCallArgs(node.arguments as EstreeNode[], scope);
        if (isSandboxConstructor(callee)) {
          return callee.construct(args);
        }
        throw new TypeError(`${safeFormatValue(callee)} is not a constructor`);
      }

      case 'TemplateLiteral': {
        const quasis = node.quasis as EstreeNode[];
        const exprs = node.expressions as EstreeNode[];
        let out = '';
        for (let i = 0; i < quasis.length; i++) {
          const qVal = quasis[i].value as { cooked?: string; raw: string };
          out += qVal.cooked ?? qVal.raw;
          if (i < exprs.length) {
            out += String(this.evalNode(exprs[i], scope));
          }
        }
        return out;
      }

      case 'SequenceExpression': {
        let last: unknown = undefined;
        for (const expr of node.expressions as EstreeNode[]) {
          last = this.evalNode(expr, scope);
        }
        return last;
      }

      case 'UnaryExpression': {
        const op = node.operator as string;
        if (op === 'typeof') {
          const arg = node.argument as EstreeNode;
          if (arg.type === 'Identifier' && !scope.has(arg.name as string)) {
            if (BLOCKED_GLOBALS.has(arg.name as string)) {
              throw new SandboxSecurityError(
                `Access to '${arg.name as string}' is blocked in the isolated sandbox.`
              );
            }
            return 'undefined';
          }
          const v = this.evalNode(arg, scope);
          if (isSandboxCallable(v) || isSandboxConstructor(v)) return 'function';
          return typeof v;
        }
        if (op === 'delete') {
          const arg = node.argument as EstreeNode;
          if (arg.type === 'MemberExpression') {
            const { obj, key } = this.getMemberTargetAndKey(arg, scope);
            if (
              obj === SAFE_MATH ||
              obj === SAFE_JSON ||
              obj === this.safeConsole ||
              isSandboxConstructor(obj)
            ) {
              throw new SandboxSecurityError(`Cannot delete built-in object property '${key}'.`);
            }
            if (obj && typeof obj === 'object') {
              return Reflect.deleteProperty(obj as object, key);
            }
            return true;
          }
          return true;
        }
        const v = this.evalNode(node.argument as EstreeNode, scope);
        switch (op) {
          case '!': return !v;
          case '+': return Number(v);
          case '-': return -Number(v);
          case '~': return ~Number(v);
          case 'void': return undefined;
          default: throw new Error(`Unsupported unary operator: ${op}`);
        }
      }

      case 'UpdateExpression': {
        const op = node.operator as '++' | '--';
        const prefix = Boolean(node.prefix);
        const arg = node.argument as EstreeNode;
        const delta = op === '++' ? 1 : -1;

        if (arg.type === 'Identifier') {
          const name = arg.name as string;
          const oldVal = Number(scope.get(name));
          const newVal = oldVal + delta;
          scope.set(name, newVal);
          return prefix ? newVal : oldVal;
        }
        if (arg.type === 'MemberExpression') {
          const { obj, key } = this.getMemberTargetAndKey(arg, scope);
          const oldVal = Number(this.readMember(obj, key));
          const newVal = oldVal + delta;
          this.assertSafeProperty(key);
          (obj as Record<string, unknown>)[key] = newVal;
          return prefix ? newVal : oldVal;
        }
        throw new Error('Invalid update expression target');
      }

      case 'LogicalExpression': {
        const left = this.evalNode(node.left as EstreeNode, scope);
        switch (node.operator) {
          case '&&': return left ? this.evalNode(node.right as EstreeNode, scope) : left;
          case '||': return left ? left : this.evalNode(node.right as EstreeNode, scope);
          case '??': return left !== null && left !== undefined ? left : this.evalNode(node.right as EstreeNode, scope);
          default: throw new Error(`Unsupported logical operator: ${String(node.operator)}`);
        }
      }

      case 'BinaryExpression': {
        const left = this.evalNode(node.left as EstreeNode, scope);
        const right = this.evalNode(node.right as EstreeNode, scope);
        switch (node.operator) {
          case '+': return (left as number) + (right as number);
          case '-': return Number(left) - Number(right);
          case '*': return Number(left) * Number(right);
          case '/': return Number(left) / Number(right);
          case '%': return Number(left) % Number(right);
          case '**': return Number(left) ** Number(right);
          case '==': return left == right;
          case '!=': return left != right;
          case '===': return left === right;
          case '!==': return left !== right;
          case '<': return (left as number) < (right as number);
          case '<=': return (left as number) <= (right as number);
          case '>': return (left as number) > (right as number);
          case '>=': return (left as number) >= (right as number);
          case '&': return Number(left) & Number(right);
          case '|': return Number(left) | Number(right);
          case '^': return Number(left) ^ Number(right);
          case '<<': return Number(left) << Number(right);
          case '>>': return Number(left) >> Number(right);
          case '>>>': return Number(left) >>> Number(right);
          case 'in': {
            const k = String(left);
            this.assertSafeProperty(k);
            return right !== null && typeof right === 'object' && k in (right as object);
          }
          case 'instanceof': {
            if (!isSandboxConstructor(right)) return false;
            switch (right.__sandboxCtor) {
              case 'Array': return Array.isArray(left);
              case 'Map': return left instanceof Map;
              case 'Set': return left instanceof Set;
              case 'RegExp': return left instanceof RegExp;
              case 'Date': return left instanceof Date;
              case 'Error': return left instanceof Error;
              case 'TypeError': return left instanceof TypeError;
              case 'RangeError': return left instanceof RangeError;
              case 'SyntaxError': return left instanceof SyntaxError;
              case 'ReferenceError': return left instanceof ReferenceError;
              case 'Object': return left !== null && typeof left === 'object';
              default: return false;
            }
          }
          default:
            throw new Error(`Unsupported binary operator: ${String(node.operator)}`);
        }
      }

      case 'AssignmentExpression': {
        const op = node.operator as string;
        const left = node.left as EstreeNode;

        if (op === '=') {
          const val = this.evalNode(node.right as EstreeNode, scope);
          this.bindPattern(left, val, scope, 'let', false);
          return val;
        }

        const readTarget = (): { current: unknown; write: (v: unknown) => void } => {
          if (left.type === 'Identifier') {
            const name = left.name as string;
            return { current: scope.get(name), write: (v) => scope.set(name, v) };
          }
          if (left.type === 'MemberExpression') {
            const { obj, key } = this.getMemberTargetAndKey(left, scope);
            return {
              current: this.readMember(obj, key),
              write: (v) => {
                this.assertSafeProperty(key);
                (obj as Record<string, unknown>)[key] = v;
              },
            };
          }
          throw new Error('Invalid assignment target');
        };

        const target = readTarget();
        if (op === '&&=') {
          if (!target.current) return target.current;
          const next = this.evalNode(node.right as EstreeNode, scope);
          target.write(next);
          return next;
        }
        if (op === '||=') {
          if (target.current) return target.current;
          const next = this.evalNode(node.right as EstreeNode, scope);
          target.write(next);
          return next;
        }
        if (op === '??=') {
          if (target.current !== null && target.current !== undefined) return target.current;
          const next = this.evalNode(node.right as EstreeNode, scope);
          target.write(next);
          return next;
        }

        const rhs = this.evalNode(node.right as EstreeNode, scope);
        let next: unknown;
        switch (op) {
          case '+=': next = (target.current as number) + (rhs as number); break;
          case '-=': next = Number(target.current) - Number(rhs); break;
          case '*=': next = Number(target.current) * Number(rhs); break;
          case '/=': next = Number(target.current) / Number(rhs); break;
          case '%=': next = Number(target.current) % Number(rhs); break;
          case '**=': next = Number(target.current) ** Number(rhs); break;
          case '&=': next = Number(target.current) & Number(rhs); break;
          case '|=': next = Number(target.current) | Number(rhs); break;
          case '^=': next = Number(target.current) ^ Number(rhs); break;
          case '<<=': next = Number(target.current) << Number(rhs); break;
          case '>>=': next = Number(target.current) >> Number(rhs); break;
          case '>>>=': next = Number(target.current) >>> Number(rhs); break;
          default: throw new Error(`Unsupported assignment operator: ${op}`);
        }
        target.write(next);
        return next;
      }

      default:
        throw new Error(`Unsupported JavaScript syntax: ${node.type}`);
    }
  }

  executeProgram(ast: EstreeNode): void {
    this.evalNode(ast, this.globalScope);
  }
}

function formatThrownError(err: unknown): { errorType: SandboxErrorType; error: string } {
  if (err instanceof SandboxSecurityError) {
    return { errorType: 'security', error: `SecurityError: ${err.message}` };
  }
  if (err instanceof SandboxTimeoutError) {
    return { errorType: 'timeout', error: `TimeoutError: ${err.message}` };
  }
  if (err instanceof SandboxUserThrow) {
    const v = err.value;
    if (v instanceof Error) return { errorType: 'runtime', error: `${v.name}: ${v.message}` };
    return { errorType: 'runtime', error: `Thrown: ${safeFormatValue(v)}` };
  }
  if (err instanceof Error) {
    return { errorType: 'runtime', error: `${err.name}: ${err.message}` };
  }
  return { errorType: 'runtime', error: String(err) };
}

export function runJsInSandbox(
  code: string,
  functionName: string,
  testCases: SandboxTestCase[],
  options: SandboxOptions = {}
): SandboxRunResult {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsed = () =>
    Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt) * 100) / 100;

  let ast: EstreeNode;
  try {
    ast = parse(code, {
      ecmaVersion: 2022,
      sourceType: 'script',
      locations: true,
    }) as unknown as EstreeNode;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      errorType: 'syntax',
      error: `SyntaxError: ${msg}`,
      durationMs: elapsed(),
      passedCount: 0,
      totalCount: testCases.length,
      results: [],
      logs: [],
    };
  }

  const interpreter = new Interpreter(options);
  try {
    interpreter.executeProgram(ast);
  } catch (err) {
    const formatted = formatThrownError(err);
    return {
      ok: false,
      errorType: formatted.errorType,
      error: formatted.error,
      durationMs: elapsed(),
      passedCount: 0,
      totalCount: testCases.length,
      results: [],
      logs: interpreter.logs,
    };
  }

  let fn: unknown;
  try {
    fn = interpreter.globalScope.get(functionName);
  } catch {
    return {
      ok: false,
      errorType: 'missing_function',
      error: `Expected function named '${functionName}'.`,
      durationMs: elapsed(),
      passedCount: 0,
      totalCount: testCases.length,
      results: [],
      logs: interpreter.logs,
    };
  }

  if (!isSandboxCallable(fn)) {
    return {
      ok: false,
      errorType: 'missing_function',
      error: `Expected '${functionName}' to be a function.`,
      durationMs: elapsed(),
      passedCount: 0,
      totalCount: testCases.length,
      results: [],
      logs: interpreter.logs,
    };
  }

  const results: SandboxTestCaseResult[] = [];
  let passedCount = 0;

  for (const tc of testCases) {
    const caseStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const caseElapsed = () =>
      Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - caseStart) * 100) / 100;
    const clonedArgs = deepCloneSafe(tc.args);
    const inputText = safeFormatValue(tc.args);
    const expectedText = safeFormatValue(tc.expected);

    try {
      const actual = fn.call(undefined, clonedArgs);
      const passed = deepEqual(actual, tc.expected);
      if (passed) passedCount += 1;
      results.push({
        passed,
        input: inputText,
        expected: expectedText,
        actual: safeFormatValue(actual),
        durationMs: caseElapsed(),
      });
    } catch (err) {
      const formatted = formatThrownError(err);
      if (formatted.errorType === 'timeout' || formatted.errorType === 'security') {
        return {
          ok: false,
          errorType: formatted.errorType,
          error: formatted.error,
          durationMs: elapsed(),
          passedCount,
          totalCount: testCases.length,
          results: [
            ...results,
            {
              passed: false,
              input: inputText,
              expected: expectedText,
              actual: formatted.error,
              durationMs: caseElapsed(),
              error: formatted.error,
              errorType: formatted.errorType,
            },
          ],
          logs: interpreter.logs,
        };
      }
      results.push({
        passed: false,
        input: inputText,
        expected: expectedText,
        actual: formatted.error,
        durationMs: caseElapsed(),
        error: formatted.error,
        errorType: formatted.errorType,
      });
    }
  }

  return {
    ok: true,
    durationMs: elapsed(),
    passedCount,
    totalCount: testCases.length,
    results,
    logs: interpreter.logs,
  };
}
