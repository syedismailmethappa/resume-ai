import { cn } from '@/src/lib/utils';

interface BrandMarkProps {
  className?: string;
  size?: number;
}

/**
 * Original IsmaAI Career mark combining a compass diamond,
 * upward trajectory arrow, and minimal center node.
 */
export function BrandMark({ className, size = 28 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="isma-grad" x1="4" y1="32" x2="32" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="55%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="32" height="32" rx="9" fill="url(#isma-grad)" fillOpacity="0.18" stroke="url(#isma-grad)" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="10.25" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1" />
      <path d="M18 7.5L23.5 24.5L18 21.1L12.5 24.5L18 7.5Z" fill="url(#isma-grad)" />
      <circle cx="18" cy="18.2" r="2" fill="#F8FBFF" className="fill-white dark:fill-[#050811]" />
    </svg>
  );
}
