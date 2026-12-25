import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  Check,
  Code2,
  FileSearch,
  FileText,
  Globe,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Map,
  Menu,
  Mic,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { CommandPalette } from './CommandPalette';
import { useAppStore } from '@/src/store/useAppStore';
import { IS_REMOTE_BACKEND } from '@/src/lib/api';
import { getSyncState, retryFailedSyncs, subscribeSyncState, type SyncState } from '@/src/lib/backendSync';
import { cn, formatRelativeTime } from '@/src/lib/utils';

const NAV_ITEMS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/resumes', label: 'Resume Studio', icon: FileText },
  { to: '/app/ats', label: 'ATS Intelligence', icon: FileSearch },
  { to: '/app/interviews', label: 'Interview Lab', icon: Mic },
  { to: '/app/coding', label: 'Coding Arena', icon: Code2 },
  { to: '/app/assessments', label: 'Skill Assessment', icon: Award },
  { to: '/app/cover-letters', label: 'Cover Letters', icon: Mail },
  { to: '/app/pipeline', label: 'Job Pipeline', icon: Briefcase },
  { to: '/app/roadmap', label: 'Career Roadmap', icon: Map },
  { to: '/app/portfolio', label: 'Portfolio Builder', icon: Globe },
  { to: '/app/copilot', label: 'Career Copilot', icon: Bot },
  { to: '/app/analytics', label: 'Career Analytics', icon: BarChart3 },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    theme,
    toggleTheme,
    sidebarCollapsed,
    toggleSidebar,
    accounts,
    currentUserId,
    logout,
    notifications,
    markAllNotificationsRead,
  } = useAppStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>(() => getSyncState());

  const user = accounts.find((a) => a.id === currentUserId);
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!IS_REMOTE_BACKEND) return;
    return subscribeSyncState(setSyncState);
  }, []);

  useEffect(() => {
    if (!IS_REMOTE_BACKEND) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (syncState.inFlight > 0 || syncState.failedCount > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [syncState.inFlight, syncState.failedCount]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((p) => !p);
      }
      if (e.key === 'Escape') {
        setPaletteOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const activeNav = NAV_ITEMS.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 flex items-center justify-between px-4 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A] shrink-0">
        <Link to="/app" className="flex items-center gap-2.5 min-w-0">
          <BrandMark size={26} />
          {!sidebarCollapsed && (
            <span className="font-display font-bold text-sm tracking-tight text-[#0B1120] dark:text-[#F1F5F9] whitespace-nowrap truncate">
              IsmaAI Career
            </span>
          )}
        </Link>
        <button
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
          className="hidden lg:inline-flex p-1 rounded-md text-[#52637A] dark:text-[#7DD3FC] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] hover:text-[#0B1120] dark:hover:text-white cursor-pointer"
        >
          {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1 rounded-md text-[#52637A] dark:text-[#7DD3FC] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={sidebarCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors',
                  isActive
                    ? 'bg-[#06B6D4]/12 text-[#0369A1] dark:text-[#F1F5F9]'
                    : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] hover:text-[#0B1120] dark:hover:text-[#F1F5F9]'
                )
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#C8D6E8]/85 dark:border-[#1E2D4A] shrink-0">
        {!sidebarCollapsed ? (
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#0B1120] dark:text-[#F1F5F9] truncate">
                {user?.profile.fullName || 'Member'}
              </div>
              <div className="text-[11px] text-[#52637A] dark:text-[#CBD5E1] truncate">
                {user?.isDemo ? 'Demo workspace' : user?.email}
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-md text-[#52637A] dark:text-[#7DD3FC] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] hover:text-[#0B1120] dark:hover:text-white cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="w-full flex justify-center p-2 rounded-lg text-[#52637A] dark:text-[#7DD3FC] hover:bg-[#E2E8F2]/65 dark:hover:bg-[#162036] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#EEF3F9] dark:bg-[#050811] text-[#0B1120] dark:text-[#F1F5F9]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block sticky top-0 h-screen border-r border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020] transition-[width] duration-200 shrink-0',
          sidebarCollapsed ? 'w-16' : 'w-60'
        )}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] h-full bg-[#F8FBFF] dark:bg-[#0A1020] border-r border-[#C8D6E8]/85 dark:border-[#1E2D4A] z-10">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 flex items-center justify-between gap-4 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#EEF3F9]/88 dark:bg-[#050811]/88 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded-lg text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F2]/85 dark:hover:bg-[#162036] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-[#52637A] dark:text-[#CBD5E1] truncate whitespace-nowrap">
              <span className="hidden sm:inline">IsmaAI Career / </span>
              <span className="text-[#0B1120] dark:text-[#F1F5F9] font-semibold">
                {activeNav?.label || 'Overview'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {IS_REMOTE_BACKEND && syncState.status === 'saving' && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-[#52637A] dark:text-[#CBD5E1]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Saving…
              </span>
            )}
            {IS_REMOTE_BACKEND && syncState.status === 'saved' && (
              <span className="hidden md:inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
            {IS_REMOTE_BACKEND && syncState.status === 'error' && (
              <button
                onClick={() => void retryFailedSyncs()}
                title={syncState.lastError || 'Save failed. Click to retry.'}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Sync failed ({syncState.failedCount}) · Retry</span>
                <RefreshCw className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 h-8 px-3 rounded-lg border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0A1020] text-xs text-[#52637A] dark:text-[#CBD5E1] hover:text-[#0B1120] dark:hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search...</span>
              <kbd className="font-mono-code text-[10px] text-[#475569] dark:text-[#22D3EE]">⌘K</kbd>
            </button>
            <button
              onClick={() => setPaletteOpen(true)}
              aria-label="Search"
              className="sm:hidden p-2 rounded-lg text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F2]/85 dark:hover:bg-[#162036] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F2]/85 dark:hover:bg-[#162036] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative p-2 rounded-lg text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F2]/85 dark:hover:bg-[#162036] cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#0284C7] text-white text-[9px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-[#C8D6E8]/85 dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] shadow-xl p-3 z-50">
                  <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#C8D6E8]/85 dark:border-[#1E2D4A]">
                    <span className="text-xs font-semibold">Notifications</span>
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-xs text-[#0284C7] dark:text-[#7DD3FC] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[#52637A] dark:text-[#7DD3FC] py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            'p-2 rounded-lg text-xs',
                            n.read ? 'opacity-65' : 'bg-[#F8FBFF] dark:bg-[#0A1020]'
                          )}
                        >
                          <div className="font-medium text-[#0B1120] dark:text-[#F1F5F9]">{n.title}</div>
                          <div className="text-[#52637A] dark:text-[#CBD5E1] mt-0.5">{n.detail}</div>
                          <div className="text-[10px] text-[#475569] dark:text-[#22D3EE] mt-1">{formatRelativeTime(n.createdAt)}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {IS_REMOTE_BACKEND && syncState.status === 'error' && (
          <div
            role="alert"
            className="px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2 bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="truncate">
                Changes could not be saved ({syncState.failedCount} pending)
                {syncState.lastError ? `: ${syncState.lastError}` : '.'}
              </span>
            </div>
            <button
              onClick={() => void retryFailedSyncs()}
              className="inline-flex items-center gap-1 font-semibold underline hover:no-underline cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry now
            </button>
          </div>
        )}

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
