import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  Briefcase,
  Code2,
  FileSearch,
  FileText,
  Globe,
  LayoutDashboard,
  Mail,
  Map,
  Mic,
  Moon,
  Search,
  Settings,
  Sun,
  Award,
} from 'lucide-react';
import { useAppStore } from '@/src/store/useAppStore';

const COMMANDS = [
  { label: 'Overview — Career Command Center', path: '/app', icon: LayoutDashboard, group: 'Navigate' },
  { label: 'Resume Studio', path: '/app/resumes', icon: FileText, group: 'Navigate' },
  { label: 'ATS Intelligence', path: '/app/ats', icon: FileSearch, group: 'Navigate' },
  { label: 'Interview Lab', path: '/app/interviews', icon: Mic, group: 'Navigate' },
  { label: 'Coding Arena', path: '/app/coding', icon: Code2, group: 'Navigate' },
  { label: 'Skill Assessment', path: '/app/assessments', icon: Award, group: 'Navigate' },
  { label: 'Cover Letters', path: '/app/cover-letters', icon: Mail, group: 'Navigate' },
  { label: 'Job Pipeline', path: '/app/pipeline', icon: Briefcase, group: 'Navigate' },
  { label: 'Career Roadmap', path: '/app/roadmap', icon: Map, group: 'Navigate' },
  { label: 'Portfolio Builder', path: '/app/portfolio', icon: Globe, group: 'Navigate' },
  { label: 'Career Copilot', path: '/app/copilot', icon: Bot, group: 'Navigate' },
  { label: 'Career Analytics', path: '/app/analytics', icon: BarChart3, group: 'Navigate' },
  { label: 'Settings', path: '/app/settings', icon: Settings, group: 'Navigate' },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { resumes, applications, theme, toggleTheme } = useAppStore();

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedNav = COMMANDS.filter((c) => !q || c.label.toLowerCase().includes(q));
  const matchedResumes = q
    ? resumes.filter((r) => r.title.toLowerCase().includes(q))
    : [];
  const matchedApps = q
    ? applications.filter(
        (a) => a.company.toLowerCase().includes(q) || a.role.toLowerCase().includes(q)
      )
    : [];

  const go = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[14vh] p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
          <Search className="w-4 h-4 text-[#475569] dark:text-[#22D3EE] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, resumes, or job applications..."
            className="w-full bg-transparent text-sm text-[#0B1120] dark:text-[#F1F5F9] placeholder:text-[#475569] focus:outline-none"
          />
          <kbd className="text-[11px] font-mono-code text-[#475569] dark:text-[#22D3EE]">Esc</kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2 space-y-2">
          <div>
            <div className="px-2 py-1 text-[11px] text-[#52637A] dark:text-[#7DD3FC]">Workspace</div>
            {matchedNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  onClick={() => go(item.path)}
                  className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg text-left text-[#334155] dark:text-[#E2E8F0] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
                >
                  <Icon className="w-4 h-4 text-[#475569] dark:text-[#22D3EE]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {matchedResumes.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[11px] text-[#52637A] dark:text-[#7DD3FC]">Resumes</div>
              {matchedResumes.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    useAppStore.getState().setActiveResume(r.id);
                    go('/app/resumes');
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg text-left text-[#334155] dark:text-[#E2E8F0] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#0284C7] dark:text-[#7DD3FC]" />
                  <span>{r.title}</span>
                </button>
              ))}
            </div>
          )}

          {matchedApps.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[11px] text-[#52637A] dark:text-[#7DD3FC]">Applications</div>
              {matchedApps.map((a) => (
                <button
                  key={a.id}
                  onClick={() => go('/app/pipeline')}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg text-left text-[#334155] dark:text-[#E2E8F0] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
                >
                  <span>
                    {a.company} — {a.role}
                  </span>
                  <span className="text-xs text-[#475569] dark:text-[#22D3EE]">{a.stage}</span>
                </button>
              ))}
            </div>
          )}

          <div className="border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] pt-2">
            <button
              onClick={() => {
                toggleTheme();
                onClose();
              }}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg text-left text-[#334155] dark:text-[#E2E8F0] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#475569] dark:text-[#22D3EE]" /> : <Moon className="w-4 h-4 text-[#475569] dark:text-[#22D3EE]" />}
              <span>Switch to {theme === 'dark' ? 'light' : 'dark'} theme</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
