import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { Button, Input, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import { DEMO_MODE_ENABLED } from '@/src/lib/api';

const signupSchema = z.object({
  fullName: z.string().min(2, 'Enter your full name.'),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

export function AuthPage() {
  const [params, setParams] = useSearchParams();
  const initialMode = params.get('mode') === 'signup' ? 'signup' : params.get('mode') === 'forgot' ? 'forgot' : 'login';
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();
  const { register, login, loginDemo } = useAppStore();

  const switchMode = (next: 'login' | 'signup' | 'forgot') => {
    setMode(next);
    setError('');
    setInfo('');
    setParams({ mode: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (mode === 'forgot') {
      const check = z.string().email().safeParse(email);
      if (!check.success) {
        setError('Enter a valid email address.');
        return;
      }
      setInfo(
        'In this local workspace preview, password reset emails are not dispatched. You can update your password anytime from Settings once signed in.'
      );
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const parsed = signupSchema.safeParse({ fullName, email, password });
        if (!parsed.success) {
          setError(parsed.error.issues[0].message);
          return;
        }
        const res = await register(parsed.data.email, parsed.data.password, parsed.data.fullName);
        if (!res.ok) {
          setError(res.error || 'Could not create account.');
          return;
        }
        toast('Account created. Let’s personalize your workspace.', 'success');
        navigate('/onboarding');
      } else {
        const parsed = loginSchema.safeParse({ email, password });
        if (!parsed.success) {
          setError(parsed.error.issues[0].message);
          return;
        }
        const res = await login(parsed.data.email, parsed.data.password);
        if (!res.ok) {
          setError(res.error || 'Sign in failed.');
          return;
        }
        const current = useAppStore.getState();
        const acc = current.accounts.find((a) => a.id === current.currentUserId);
        navigate(acc?.onboardingCompleted ? '/app' : '/onboarding');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    if (!DEMO_MODE_ENABLED) return;
    setBusy(true);
    await loginDemo();
    toast('Loaded interactive demo workspace.', 'success');
    navigate('/app');
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F8FAFC] dark:bg-[#08090D]">
      {/* Left Photography Column */}
      <div className="hidden lg:block lg:col-span-6 relative overflow-hidden border-r border-slate-200 dark:border-[#252936]">
        <img
          src="/src/assets/images/auth_career_studio_1798173819345.jpg"
          alt="Focused dark architectural workspace"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08090D]/90 via-[#08090D]/30 to-[#08090D]/20 p-10 flex flex-col justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-white w-fit">
            <BrandMark size={30} />
            <span className="font-display font-bold text-lg tracking-tight">CareerPilot AI</span>
          </Link>
          <div className="max-w-md text-white">
            <h2 className="font-display text-3xl font-bold leading-tight">
              Turn Your Potential Into Opportunity.
            </h2>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Structured resume drafting, transparent ATS scoring, adaptive mock interviews, and weekly career planning—kept calm and private.
            </p>
          </div>
        </div>
      </div>

      {/* Right Auth Form Column */}
      <div className="lg:col-span-6 flex flex-col justify-center px-6 sm:px-12 py-12">
        <div className="w-full max-w-md mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </Link>

          <div className="flex lg:hidden items-center gap-2.5 mb-6">
            <BrandMark size={26} />
            <span className="font-display font-bold text-base">CareerPilot AI</span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {mode === 'signup'
              ? 'Create your account'
              : mode === 'forgot'
              ? 'Reset your password'
              : 'Welcome back'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8]">
            {mode === 'signup'
              ? 'Start building resumes and practicing interviews for free.'
              : mode === 'forgot'
              ? 'Enter your email address to view recovery instructions.'
              : 'Sign in to access your Career Command Center.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Full name
                </label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ananya Krishnan"
                  autoComplete="name"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email address
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                autoComplete="email"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs text-[#6366F1] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                />
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            {info && (
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#252936] bg-slate-100 dark:bg-[#151821] text-xs text-slate-700 dark:text-slate-300">
                {info}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full justify-center" disabled={busy}>
              {mode === 'signup'
                ? 'Create Account'
                : mode === 'forgot'
                ? 'Continue'
                : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {DEMO_MODE_ENABLED && (
            <>
              <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
                <div className="h-px flex-1 bg-slate-200 dark:bg-[#252936]" />
                <span>or explore immediately</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-[#252936]" />
              </div>

              <Button
                variant="outline"
                size="lg"
                className="w-full justify-center"
                onClick={handleDemo}
                disabled={busy}
              >
                Enter Demo Workspace
              </Button>
            </>
          )}

          <p className="mt-6 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
            {mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-[#6366F1] font-medium hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                New to CareerPilot AI?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="text-[#6366F1] font-medium hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            )}
          </p>
          <p className="mt-4 text-center text-[11px] text-slate-400">
            Passwords are hashed with SHA-256 locally in this preview workspace. Never reuse sensitive credentials here.
          </p>
        </div>
      </div>
    </div>
  );
}
