import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Download, Monitor, Moon, Shield, Sun, Trash2 } from 'lucide-react';
import { Button, Input, Modal, Select, Surface, Textarea, useToast } from '@/src/components/ui';
import { useAppStore } from '@/src/store/useAppStore';
import { exportJSONData } from '@/src/lib/exporters';
import { formatRelativeTime } from '@/src/lib/utils';
import type { ThemeMode } from '@/src/types';

const PLANS = [
  {
    name: 'Free',
    price: '₹0',
    period: '/month',
    current: true,
    features: ['Resume Studio & 20 templates', 'ATS compatibility analysis', 'Coding Arena (30+ challenges)', 'Job Pipeline & Analytics'],
  },
  {
    name: 'Pro',
    price: '₹299',
    period: '/month',
    current: false,
    features: ['Higher AI generation quota', 'Unlimited version snapshots', 'Priority interview evaluation', 'Extended portfolio themes'],
  },
  {
    name: 'Premium',
    price: '₹599',
    period: '/month',
    current: false,
    features: ['Highest AI usage allowance', 'Full job preparation suites', 'Dedicated export bundles', 'Team / mentor sharing (planned)'],
  },
];

export function Settings() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const state = useAppStore();
  const user = state.accounts.find((a) => a.id === state.currentUserId);

  const [fullName, setFullName] = useState(user?.profile.fullName || '');
  const [headline, setHeadline] = useState(user?.profile.headline || '');
  const [desiredRole, setDesiredRole] = useState(user?.profile.desiredRole || '');
  const [location, setLocation] = useState(user?.profile.preferredLocation || '');
  const [skillsText, setSkillsText] = useState((user?.profile.technicalSkills || []).join(', '));
  const [goals, setGoals] = useState(user?.profile.careerGoals || '');

  const [notifyInterviews, setNotifyInterviews] = useState(true);
  const [notifyFollowUps, setNotifyFollowUps] = useState(true);
  const [notifyRoadmap, setNotifyRoadmap] = useState(false);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!user) return null;

  const saveProfile = () => {
    state.updateProfile({
      fullName: fullName.trim(),
      headline: headline.trim(),
      desiredRole: desiredRole.trim(),
      preferredLocation: location.trim(),
      technicalSkills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      careerGoals: goals.trim(),
    });
    toast('Profile updated', 'success');
  };

  const handlePasswordChange = async () => {
    if (newPwd.length < 8) {
      toast('New password must be at least 8 characters.', 'error');
      return;
    }
    const res = await state.changePassword(currentPwd, newPwd);
    if (!res.ok) {
      toast(res.error || 'Could not change password.', 'error');
      return;
    }
    setCurrentPwd('');
    setNewPwd('');
    toast('Password updated successfully', 'success');
  };

  const handleExportAll = () => {
    exportJSONData(
      {
        exportedAt: new Date().toISOString(),
        account: { email: user.email, emailVerified: user.emailVerified, profile: user.profile },
        resumes: state.resumes,
        atsHistory: state.atsHistory,
        interviewHistory: state.interviewHistory,
        applications: state.applications,
        coverLetters: state.coverLetters,
        roadmap: state.roadmap,
        skillAttempts: state.skillAttempts,
        conversations: state.conversations,
      },
      'careerpilot-ai-personal-data.json'
    );
    toast('Downloaded personal data export', 'success');
  };

  const handleDeleteAccount = () => {
    state.deleteAccount();
    setDeleteOpen(false);
    navigate('/');
    toast('Account and local data deleted');
  };

  const themeOptions: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
          Manage your profile, appearance, language, AI privacy consent, plan overview, security, and data exports.
        </p>
      </div>

      {/* Profile */}
      <Surface className="p-6 space-y-4">
        <h2 className="text-base font-semibold">Profile information</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full name</label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Desired role</label>
            <Input value={desiredRole} onChange={(e) => setDesiredRole(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Headline</label>
            <Input value={headline} onChange={(e) => setHeadline(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Preferred location</label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Technical skills (comma-separated)</label>
          <Input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Career goals</label>
          <Textarea rows={2} value={goals} onChange={(e) => setGoals(e.target.value)} />
        </div>
        <div className="flex justify-end">
          <Button size="sm" onClick={saveProfile}>Save Profile</Button>
        </div>
      </Surface>

      {/* Appearance & Language */}
      <Surface className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Appearance</h2>
            <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] mt-0.5">Choose light, dark, or match your operating system.</p>
          </div>
          <div className="inline-flex p-1 rounded-lg bg-[#E2E8F2]/65 dark:bg-[#0A1020] border border-[#C8D6E8]/85 dark:border-[#1E2D4A] text-xs">
            {themeOptions.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => state.setTheme(value)}
                className={`px-3 py-1.5 rounded inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  state.theme === value
                    ? 'bg-[#F8FBFF] dark:bg-[#162036] font-medium shadow-sm'
                    : 'text-[#52637A] dark:text-[#7DD3FC] hover:text-[#0B1120] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium">Preferred AI &amp; interview language</div>
            <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] mt-0.5">Applied as the default language in Interview Lab.</p>
          </div>
          <Select
            value={state.language}
            onChange={(e) => state.setLanguage(e.target.value as 'en' | 'ta')}
            className="w-40 text-xs h-9"
          >
            <option value="en">English</option>
            <option value="ta">தமிழ் (Tamil)</option>
          </Select>
        </div>

        <div className="pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium">{user.email}</div>
            <div className="text-xs text-[#52637A] dark:text-[#7DD3FC] mt-0.5">
              {user.emailVerified ? 'Email verified in workspace' : 'Email not yet verified'}
            </div>
          </div>
          {!user.emailVerified && (
            <Button variant="outline" size="sm" onClick={() => { state.verifyEmail(); toast('Email marked verified', 'success'); }}>
              Verify Email
            </Button>
          )}
        </div>
      </Surface>

      {/* AI Privacy & Notifications */}
      <Surface className="p-6 space-y-5">
        <div className="flex items-start gap-3">
          <Shield className="w-4 h-4 text-[#0284C7] dark:text-[#7DD3FC] shrink-0 mt-0.5" />
          <div className="space-y-2 flex-1">
            <h2 className="text-base font-semibold">AI privacy &amp; consent</h2>
            <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] leading-relaxed">
              When you run AI actions (ATS advice, mock interviews, cover letters, coding hints), only the relevant text excerpt is sent through our server proxy to Google Gemini. Requests set <code className="font-mono-code">store: false</code> and raw audio/video is never saved.
            </p>
            <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={state.aiConsentGiven}
                onChange={(e) => state.setAIConsent(e.target.checked)}
                className="accent-[#0284C7]"
              />
              <span>I consent to sending selected career text to the server-side Gemini proxy for AI assistance.</span>
            </label>
          </div>
        </div>

        <div className="pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] space-y-2 text-xs">
          <div className="font-semibold text-[#52637A] dark:text-[#7DD3FC] mb-2">Notification preferences (in-app)</div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={notifyInterviews} onChange={(e) => setNotifyInterviews(e.target.checked)} className="accent-[#0284C7]" />
            <span>Upcoming interview reminders</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={notifyFollowUps} onChange={(e) => setNotifyFollowUps(e.target.checked)} className="accent-[#0284C7]" />
            <span>Application follow-up date alerts</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={notifyRoadmap} onChange={(e) => setNotifyRoadmap(e.target.checked)} className="accent-[#0284C7]" />
            <span>Weekly roadmap milestone nudges</span>
          </label>
        </div>
      </Surface>

      {/* Subscription Preview (INR, ENABLE_BILLING=false) */}
      <Surface className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Plans &amp; billing</h2>
            <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] mt-0.5">
              Billing is currently disabled (<code className="font-mono-code">ENABLE_BILLING=false</code>). No payment card or transaction is processed.
            </p>
          </div>
          <span className="text-xs font-mono-code text-[#52637A] dark:text-[#7DD3FC]">AI actions logged: {state.aiUsageCount}</span>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`p-4 rounded-xl border space-y-3 ${
                plan.current
                  ? 'border-[#0284C7] bg-[#06B6D4]/6'
                  : 'border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF]/70 dark:bg-[#0A1020]'
              }`}
            >
              <div>
                <div className="text-sm font-semibold">{plan.name}</div>
                <div className="mt-1 flex items-baseline gap-0.5">
                  <span className="font-display text-2xl font-bold tabular-nums">{plan.price}</span>
                  <span className="text-xs text-[#52637A] dark:text-[#7DD3FC]">{plan.period}</span>
                </div>
              </div>
              <ul className="space-y-1.5 text-xs text-[#334155] dark:text-[#CBD5E1]">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#7DD3FC] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button variant={plan.current ? 'outline' : 'secondary'} size="sm" className="w-full justify-center" disabled>
                {plan.current ? 'Active Plan' : 'Billing Disabled'}
              </Button>
            </div>
          ))}
        </div>
      </Surface>

      {/* Security & Sessions */}
      <Surface className="p-6 space-y-5">
        <h2 className="text-base font-semibold">Security &amp; sessions</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <Input
            type="password"
            placeholder="Current password"
            value={currentPwd}
            onChange={(e) => setCurrentPwd(e.target.value)}
          />
          <Input
            type="password"
            placeholder="New password (8+ chars)"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
          />
        </div>
        <Button variant="outline" size="sm" onClick={handlePasswordChange}>
          Update Password
        </Button>

        <div className="pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] space-y-2">
          <div className="text-xs font-semibold text-[#52637A] dark:text-[#7DD3FC]">Active browser sessions</div>
          {user.sessions.map((sess) => (
            <div
              key={sess.id}
              className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F8FBFF] dark:bg-[#0A1020] text-xs"
            >
              <div>
                <div className="font-medium">{sess.device}</div>
                <div className="text-[#52637A] dark:text-[#7DD3FC]">Last active {formatRelativeTime(sess.lastActive)}</div>
              </div>
              {sess.current ? (
                <span className="text-emerald-600 dark:text-emerald-400">Current</span>
              ) : (
                <button
                  onClick={() => state.revokeSession(sess.id)}
                  className="text-red-500 hover:underline cursor-pointer"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </Surface>

      {/* Data Export & Delete */}
      <Surface className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Personal data export</h2>
            <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] mt-0.5">
              Download a JSON archive of your profile, resumes, analyses, interviews, conversations, and applications.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handleExportAll}>
            <Download className="w-4 h-4" />
            Export JSON
          </Button>
        </div>

        <div className="pt-4 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-red-600 dark:text-red-400">Delete account</div>
            <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] mt-0.5">
              Permanently remove your account and all saved workspace data from this browser.
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="w-4 h-4" />
            Delete Account
          </Button>
        </div>
      </Surface>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account?"
        description="This permanently erases all resumes, ATS analyses, interview reports, and pipeline entries."
        size="sm"
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleDeleteAccount}>Confirm Deletion</Button>
        </div>
      </Modal>
    </div>
  );
}
