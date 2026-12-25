import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { Button, Input, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import { DEMO_MODE_ENABLED } from '@/src/lib/api';
import authSummitLionImg from '@/src/assets/images/auth_summit_lion_3d_1798198006224.jpg';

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
    <div className="relative min-h-screen w-full overflow-hidden bg-[#050811] text-[#F1F5F9]">
      {/* Full-bleed 3D Motivational Climb Background */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src={authSummitLionImg}
          alt="3D illustration of a determined lion climbing a stormy dark peak toward a radiant summit as an eagle soars above"
          className="w-full h-full object-cover object-[42%_center] scale-[1.02]"
        />
        {/* Balanced obsidian scrims keep the 3D scene vivid while ensuring crisp text contrast */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#050811]/72 via-[#050811]/35 to-[#050811]/86" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/92 via-transparent to-[#050811]/45" />
      </div>

      {/* Main Content Layer */}
      <div className="relative z-10 min-h-screen max-w-7xl mx-auto px-6 sm:px-10 py-8 lg:py-12 grid lg:grid-cols-12 gap-10 items-stretch">
        {/* Left Atmospheric Motivation Column */}
        <div className="hidden lg:flex lg:col-span-7 flex-col justify-between pr-8">
          <Link to="/" className="flex items-center gap-2.5 text-white w-fit group">
            <BrandMark size={32} />
            <span className="font-display font-bold text-lg tracking-tight group-hover:text-[#7DD3FC] transition-colors">
              IsmaCareer AI
            </span>
          </Link>

          <div className="max-w-lg pb-4">
            <p className="text-xs font-mono-code font-semibold tracking-widest uppercase text-[#22D3EE] mb-3">
              Keep Climbing
            </p>
            <h2 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-white drop-shadow-[0_4px_24px_rgba(5,8,17,0.85)]">
              Every hard climb builds the strength to stand at the top.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#CBD5E1] leading-relaxed drop-shadow-[0_2px_12px_rgba(5,8,17,0.85)]">
              No dream is won easily—just like climbing through a storm toward the peak, every resume tweak, practice answer, and late night pushes you closer to your goal.
            </p>
          </div>
        </div>

        {/* Right Frosted Glass Auth Card */}
        <div className="lg:col-span-5 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto rounded-2xl border border-[#38BDF8]/25 bg-[#050811]/78 backdrop-blur-xl p-7 sm:p-9 shadow-2xl shadow-cyan-500/10">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#22D3EE] transition-colors mb-6"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to home
            </Link>

            <div className="flex lg:hidden items-center gap-2.5 mb-5">
              <BrandMark size={26} />
              <span className="font-display font-bold text-base text-white">IsmaCareer AI</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {mode === 'signup'
                ? 'Create your account'
                : mode === 'forgot'
                ? 'Reset your password'
                : 'Welcome back'}
            </h1>
            <p className="mt-2 text-sm text-[#CBD5E1]">
              {mode === 'signup'
                ? 'Start building resumes and practicing interviews for free.'
                : mode === 'forgot'
                ? 'Enter your email address to view recovery instructions.'
                : 'Sign in to continue climbing toward your dream role.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                    Full name
                  </label>
                  <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ananya Krishnan"
                    autoComplete="name"
                    className="!bg-[#0A1020]/90 !border-[#1E2D4A] !text-[#F1F5F9] placeholder:!text-[#64748B]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Email address
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  autoComplete="email"
                  className="!bg-[#0A1020]/90 !border-[#1E2D4A] !text-[#F1F5F9] placeholder:!text-[#64748B]"
                />
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[#CBD5E1]">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs text-[#7DD3FC] hover:text-[#22D3EE] hover:underline cursor-pointer"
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
                    className="!bg-[#0A1020]/90 !border-[#1E2D4A] !text-[#F1F5F9] placeholder:!text-[#64748B]"
                  />
                </div>
              )}

              {error && (
                <div className="p-3 rounded-lg border border-red-800/80 bg-red-950/55 text-xs text-red-200">
                  {error}
                </div>
              )}
              {info && (
                <div className="p-3 rounded-lg border border-[#1E2D4A] bg-[#0F172A]/90 text-xs text-[#CBD5E1]">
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
                <div className="my-6 flex items-center gap-3 text-xs text-[#7DD3FC]">
                  <div className="h-px flex-1 bg-[#1E2D4A]" />
                  <span>or explore immediately</span>
                  <div className="h-px flex-1 bg-[#1E2D4A]" />
                </div>

                <Button
                  variant="outline"
                  size="lg"
                  className="w-full justify-center !bg-[#0A1020]/85 !border-[#1E2D4A] !text-[#F1F5F9] hover:!bg-[#162036]"
                  onClick={handleDemo}
                  disabled={busy}
                >
                  Enter Demo Workspace
                </Button>
              </>
            )}

            <p className="mt-6 text-center text-xs text-[#94A3B8]">
              {mode === 'signup' ? (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-[#22D3EE] font-medium hover:underline cursor-pointer"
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
                    className="text-[#22D3EE] font-medium hover:underline cursor-pointer"
                  >
                    Create an account
                  </button>
                </>
              )}
            </p>
            <p className="mt-4 text-center text-[11px] text-[#7DD3FC]/80">
              Passwords are hashed with SHA-256 locally in this preview workspace. Never reuse sensitive credentials here.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
