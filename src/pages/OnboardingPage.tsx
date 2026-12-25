import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { Button, Input, Select, Textarea } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import type { OnboardingData } from '@/src/types';

const STEPS = [
  'Identity',
  'Education & Experience',
  'Target Roles',
  'Skills',
  'Goals & Location',
  'Interview Readiness',
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { accounts, currentUserId, completeOnboarding } = useAppStore();
  const user = accounts.find((a) => a.id === currentUserId);

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<OnboardingData>(
    user?.profile || {
      fullName: '',
      headline: '',
      education: '',
      experienceLevel: 'Mid-Level (2-5 yrs)',
      currentRole: '',
      desiredRole: '',
      technicalSkills: [],
      softSkills: [],
      preferredIndustry: '',
      careerGoals: '',
      preferredLocation: '',
      learningAvailability: '4-6 hours / week',
      interviewConfidence: 3,
    }
  );
  const [techInput, setTechInput] = useState(form.technicalSkills.join(', '));
  const [softInput, setSoftInput] = useState(form.softSkills.join(', '));

  const parseList = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);

  const finish = () => {
    const finalData: OnboardingData = {
      ...form,
      technicalSkills: parseList(techInput),
      softSkills: parseList(softInput),
    };
    completeOnboarding(finalData);
    navigate('/app');
  };

  const next = () => {
    if (step < STEPS.length - 1) setStep((s) => s + 1);
    else finish();
  };

  return (
    <div className="min-h-screen bg-[#EEF3F9] dark:bg-[#050811] text-[#0B1120] dark:text-[#F1F5F9] flex flex-col">
      <header className="h-16 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A] px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandMark size={26} />
          <span className="font-display font-bold text-sm">IsmaCareer AI</span>
        </div>
        <button
          onClick={finish}
          className="text-xs font-medium text-[#52637A] dark:text-[#7DD3FC] hover:text-[#0B1120] dark:hover:text-white cursor-pointer"
        >
          Skip remaining &amp; open dashboard
        </button>
      </header>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-xl">
          {/* Progress */}
          <div className="mb-8">
            <div className="flex items-center justify-between text-xs text-[#52637A] dark:text-[#CBD5E1] mb-2">
              <span>
                Step {step + 1} of {STEPS.length} · {STEPS[step]}
              </span>
              <span className="tabular-nums">{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E2E8F2] dark:bg-[#162036] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#06B6D4] to-[#6366F1] transition-all duration-300"
                style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] p-7">
            {step === 0 && (
              <div className="space-y-4">
                <h1 className="font-display text-2xl font-bold tracking-tight">Tell us who you are</h1>
                <p className="text-sm text-[#52637A] dark:text-[#CBD5E1]">
                  This personalizes your starter resume and Command Center greeting.
                </p>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Full name</label>
                  <Input
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="e.g., Priya Raman"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Professional headline (optional)</label>
                  <Input
                    value={form.headline}
                    onChange={(e) => setForm({ ...form, headline: e.target.value })}
                    placeholder="e.g., Backend Engineer · Python, Django & PostgreSQL"
                  />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h1 className="font-display text-2xl font-bold tracking-tight">Education &amp; experience</h1>
                <p className="text-sm text-[#52637A] dark:text-[#CBD5E1]">
                  Used to tailor interview difficulty and ATS recommendations.
                </p>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Highest education</label>
                  <Input
                    value={form.education}
                    onChange={(e) => setForm({ ...form, education: e.target.value })}
                    placeholder="e.g., B.Tech Computer Science, NIT Trichy"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Career experience level</label>
                  <Select
                    value={form.experienceLevel}
                    onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
                  >
                    <option>Student / Fresher</option>
                    <option>Junior (0-2 yrs)</option>
                    <option>Mid-Level (2-5 yrs)</option>
                    <option>Senior (5+ yrs)</option>
                    <option>Lead / Manager</option>
                  </Select>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h1 className="font-display text-2xl font-bold tracking-tight">Current &amp; desired roles</h1>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Current job role (optional)</label>
                  <Input
                    value={form.currentRole}
                    onChange={(e) => setForm({ ...form, currentRole: e.target.value })}
                    placeholder="e.g., Software Engineer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Desired job role</label>
                  <Input
                    value={form.desiredRole}
                    onChange={(e) => setForm({ ...form, desiredRole: e.target.value })}
                    placeholder="e.g., Senior Full Stack Engineer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Preferred industry (optional)</label>
                  <Input
                    value={form.preferredIndustry}
                    onChange={(e) => setForm({ ...form, preferredIndustry: e.target.value })}
                    placeholder="e.g., SaaS, FinTech, HealthTech, AI"
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h1 className="font-display text-2xl font-bold tracking-tight">Your skills profile</h1>
                <p className="text-sm text-[#52637A] dark:text-[#CBD5E1]">
                  Separate skills with commas. You can update these anytime in Settings.
                </p>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Technical skills</label>
                  <Textarea
                    rows={3}
                    value={techInput}
                    onChange={(e) => setTechInput(e.target.value)}
                    placeholder="React, TypeScript, Python, Django, PostgreSQL, Docker"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Soft skills</label>
                  <Input
                    value={softInput}
                    onChange={(e) => setSoftInput(e.target.value)}
                    placeholder="Communication, System thinking, Mentoring"
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <h1 className="font-display text-2xl font-bold tracking-tight">Goals &amp; learning pace</h1>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Primary career goal</label>
                  <Textarea
                    rows={3}
                    value={form.careerGoals}
                    onChange={(e) => setForm({ ...form, careerGoals: e.target.value })}
                    placeholder="e.g., Transition into a product engineering role focused on scalable APIs."
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1.5">Preferred job location</label>
                    <Input
                      value={form.preferredLocation}
                      onChange={(e) => setForm({ ...form, preferredLocation: e.target.value })}
                      placeholder="e.g., Chennai / Remote"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1.5">Weekly learning time</label>
                    <Select
                      value={form.learningAvailability}
                      onChange={(e) => setForm({ ...form, learningAvailability: e.target.value })}
                    >
                      <option>2-3 hours / week</option>
                      <option>4-6 hours / week</option>
                      <option>6-8 hours / week</option>
                      <option>10+ hours / week</option>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-5">
                <h1 className="font-display text-2xl font-bold tracking-tight">Interview confidence</h1>
                <p className="text-sm text-[#52637A] dark:text-[#CBD5E1]">
                  Self-assess how comfortable you feel right now in live interviews (1 = just starting, 5 = very confident).
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setForm({ ...form, interviewConfidence: n })}
                      className={`h-14 rounded-lg border font-display text-lg font-bold cursor-pointer transition-colors ${
                        form.interviewConfidence === n
                          ? 'bg-[#0284C7] border-[#0284C7] text-white'
                          : 'border-[#C8D6E8]/85 dark:border-[#1E2D4A] hover:bg-[#F8FBFF] dark:hover:bg-[#162036]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#52637A] dark:text-[#7DD3FC]">
                  Selected: {form.interviewConfidence}/5. We’ll generate your personalized Command Center next.
                </p>
              </div>
            )}

            <div className="mt-8 pt-5 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] flex items-center justify-between">
              <Button
                variant="ghost"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
              <Button onClick={next}>
                {step === STEPS.length - 1 ? (
                  <>
                    Finish Setup
                    <Check className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
