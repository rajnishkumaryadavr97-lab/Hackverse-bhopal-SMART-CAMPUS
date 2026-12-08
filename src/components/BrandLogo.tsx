import { useState } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-7 h-7 rounded-md',
  md: 'w-8 h-8 rounded-lg',
  lg: 'w-11 h-11 rounded-xl',
};

const TEXT_SIZE_MAP = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-xl',
};

export function BrandLogo({ size = 'md', showText = true, className = '' }: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <span
        className={`${SIZE_MAP[size]} overflow-hidden bg-[#0F172A] border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center shrink-0`}
      >
        {!imgError ? (
          <img
            src="/src/assets/images/campusone_brand_logo_1796722688400.jpg"
            alt="CampusOne AI emblem"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover scale-[1.32]"
          />
        ) : (
          <svg viewBox="0 0 32 32" className="w-4/5 h-4/5" fill="none" aria-hidden="true">
            <path
              d="M7 25V14a9 9 0 0 1 18 0v11"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <polygon
              points="16,11 21,14 21,20 16,23 11,20 11,14"
              stroke="#0891B2"
              strokeWidth="2.2"
              fill="none"
            />
            <circle cx="16" cy="17" r="2" fill="#0891B2" />
          </svg>
        )}
      </span>
      {showText && (
        <span className={`font-display ${TEXT_SIZE_MAP[size]} font-bold tracking-tight text-slate-900 dark:text-white`}>
          CampusOne AI
        </span>
      )}
    </span>
  );
}
