import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

// ---------- Button ----------
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<string, string> = {
      primary:
        'bg-[#0284C7] dark:bg-[#0891B2] text-white hover:bg-[#0369A1] dark:hover:bg-[#06B6D4] active:bg-[#075985] shadow-sm shadow-cyan-500/20 disabled:opacity-50',
      secondary:
        'bg-[#0F172A] text-white hover:bg-[#1E293B] dark:bg-[#E2E8F0] dark:text-[#050811] dark:hover:bg-white disabled:opacity-50',
      outline:
        'border border-[#C8D6E8] dark:border-[#1E2D4A] bg-[#F8FBFF]/90 dark:bg-[#0F172A]/90 text-[#0B1120] dark:text-[#F1F5F9] hover:bg-[#E2E8F0] dark:hover:bg-[#162036] hover:border-[#38BDF8]/60 disabled:opacity-50',
      ghost:
        'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F0]/80 dark:hover:bg-[#162036]/80 hover:text-[#0B1120] dark:hover:text-white disabled:opacity-50',
      danger:
        'bg-[#BE123C] text-white hover:bg-[#9F1239] disabled:opacity-50',
    };
    const sizes: Record<string, string> = {
      sm: 'h-8 px-3 text-xs rounded-md gap-1.5',
      md: 'h-9 px-4 text-sm rounded-lg gap-2',
      lg: 'h-11 px-5 text-sm rounded-lg gap-2',
      icon: 'h-9 w-9 rounded-lg justify-center',
    };
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FBFF] dark:focus-visible:ring-offset-[#050811] cursor-pointer disabled:cursor-not-allowed',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

// ---------- Input / Textarea / Select ----------
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full h-10 px-3 text-sm rounded-lg border border-[#C8D6E8] dark:border-[#1E2D4A] bg-white/95 dark:bg-[#0A1020] text-[#0B1120] dark:text-[#F1F5F9] placeholder:text-[#52637A]/65 dark:placeholder:text-[#94A3B8]/60 focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/45 focus:border-[#0284C7] dark:focus:border-[#22D3EE] transition-colors',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full px-3 py-2.5 text-sm rounded-lg border border-[#C8D6E8] dark:border-[#1E2D4A] bg-white/95 dark:bg-[#0A1020] text-[#0B1120] dark:text-[#F1F5F9] placeholder:text-[#52637A]/65 dark:placeholder:text-[#94A3B8]/60 focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/45 focus:border-[#0284C7] dark:focus:border-[#22D3EE] transition-colors resize-y',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'w-full h-10 px-3 text-sm rounded-lg border border-[#C8D6E8] dark:border-[#1E2D4A] bg-white/95 dark:bg-[#0A1020] text-[#0B1120] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/45 focus:border-[#0284C7] dark:focus:border-[#22D3EE] transition-colors',
        className
      )}
      {...props}
    />
  )
);
Select.displayName = 'Select';

// ---------- Surface Panel ----------
export function Surface({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[#C8D6E8]/90 dark:border-[#1E2D4A] bg-[#F8FBFF]/90 dark:bg-[#0F172A]/85 backdrop-blur-sm',
        className
      )}
    >
      {children}
    </div>
  );
}

// ---------- Modal ----------
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const maxW = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          'w-full rounded-xl border border-[#C8D6E8] dark:border-[#1E2D4A] bg-[#F8FBFF] dark:bg-[#0F172A] shadow-2xl max-h-[88vh] flex flex-col',
          maxW
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#C8D6E8]/80 dark:border-[#1E2D4A]">
          <div>
            <h3 className="text-base font-semibold text-[#0B1120] dark:text-[#F1F5F9]">{title}</h3>
            {description && (
              <p className="mt-1 text-xs text-[#334155] dark:text-[#CBD5E1]">{description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F0] dark:hover:bg-[#162036] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

// ---------- Score Ring ----------
export function ScoreRing({
  score,
  size = 112,
  strokeWidth = 9,
  label,
}: {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const strokeColor =
    clamped >= 78 ? '#10B981' : clamped >= 55 ? '#F97316' : '#FACC15';

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-[#E2E8F0] dark:text-[#1E2D4A]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display font-bold tabular-nums text-[#0B1120] dark:text-[#F1F5F9]" style={{ fontSize: size * 0.24 }}>
          {clamped}
        </span>
        {label && (
          <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1]">{label}</span>
        )}
      </div>
    </div>
  );
}

// ---------- Animated Counter ----------
export function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const duration = 550;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

// ---------- Skeleton ----------
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-md bg-[#E2E8F0] dark:bg-[#162036]',
        className
      )}
    />
  );
}

// ---------- Toast System ----------
interface ToastItem {
  id: string;
  title: string;
  tone: 'default' | 'success' | 'error';
}
interface ToastContextValue {
  toast: (title: string, tone?: ToastItem['tone']) => void;
}
const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const toast = useCallback((title: string, tone: ToastItem['tone'] = 'default') => {
    const id = Math.random().toString(36).slice(2);
    setItems((prev) => [...prev, { id, title, tone }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((x) => x.id !== id));
    }, 3400);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm pointer-events-none">
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              'pointer-events-auto px-4 py-2.5 rounded-lg border text-sm shadow-lg transition-all',
              item.tone === 'error'
                ? 'bg-[#881337] border-[#FB7185] text-white'
                : item.tone === 'success'
                ? 'bg-[#0E7490] border-[#22D3EE] text-white'
                : 'bg-[#F8FBFF] dark:bg-[#0F172A] border-[#C8D6E8] dark:border-[#1E2D4A] text-[#0B1120] dark:text-[#F1F5F9]'
            )}
          >
            {item.title}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
