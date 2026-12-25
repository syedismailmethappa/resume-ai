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
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#EEF3F9] dark:bg-[#050811]">
      {/* Left Photography Column */}
      <div className="hidden lg:block lg:col-span-6 relative overflow-hidden border-r border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
        <img
          src="/src/assets/images/auth_career_studio_1798173819345.jpg"
          alt="Focused dark architectural workspace"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/92 via-[#0A1020]/38 to-[#050811]/20 p-10 flex flex-col justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-white w-fit">
            <BrandMark size={30} />
            <span className="font-display font-bold text-lg tracking-tight">IsmaCareer AI</span>
          </Link>
          <div className="max-w-md text-white">
            <h2 className="font-display text-3xl font-bold leading-tight">
              Turn Your Potential Into Opportunity.
            </h2>
            <p className="mt-3 text-sm text-[#7DD3FC] leading-relaxed">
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
            className="inline-flex items-center gap-1.5 text-xs text-[#52637A] dark:text-[#7DD3FC] hover:text-[#0B1120] dark:hover:text-white mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </Link>

          <div className="flex lg:hidden items-center gap-2.5 mb-6">
            <BrandMark size={26} />
            <span className="font-display font-bold text-base">IsmaCareer AI</span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1120] dark:text-[#F1F5F9]">
            {mode === 'signup'
              ? 'Create your account'
              : mode === 'forgot'
              ? 'Reset your password'
              : 'Welcome back'}
          </h1>
          <p className="mt-2 text-sm text-[#334155] dark:text-[#CBD5E1]">
            {mode === 'signup'
              ? 'Start building resumes and practicing interviews for free.'
              : mode === 'forgot'
              ? 'Enter your email address to view recovery instructions.'
              : 'Sign in to access your Career Command Center.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1] mb-1.5">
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
              <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1] mb-1.5">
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
                  <label className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs text-[#0284C7] dark:text-[#7DD3FC] hover:underline cursor-pointer"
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
              <div className="p-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#E2E8F2]/65 dark:bg-[#0F172A] text-xs text-[#334155] dark:text-[#CBD5E1]">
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
              <div className="my-6 flex items-center gap-3 text-xs text-[#475569] dark:text-[#22D3EE]">
                <div className="h-px flex-1 bg-[#E2E8F2] dark:bg-[#162036]" />
                <span>or explore immediately</span>
                <div className="h-px flex-1 bg-[#E2E8F2] dark:bg-[#162036]" />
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

          <p className="mt-6 text-center text-xs text-[#52637A] dark:text-[#CBD5E1]">
            {mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-[#0284C7] dark:text-[#7DD3FC] font-medium hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                New to IsmaCareer AI?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="text-[#0284C7] dark:text-[#7DD3FC] font-medium hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            )}
          </p>
          <p className="mt-4 text-center text-[11px] text-[#475569] dark:text-[#22D3EE]">
            Passwords are hashed with SHA-256 locally in this preview workspace. Never reuse sensitive credentials here.
          </p>
        </div>
      </div>
    </div>
  );
}
