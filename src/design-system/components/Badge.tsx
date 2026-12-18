import React from 'react';

export type BadgeTone = 'neutral' | 'yellow' | 'emerald' | 'navy' | 'amber' | 'red';

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[#F1F1EC] text-[#525866] border-[#E5E5E0]',
  yellow: 'bg-[#FDE047] text-[#0D0F12] border-[#FACC15]',
  emerald: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
  navy: 'bg-[#0D0F12] text-white border-[#0D0F12]',
  amber: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  red: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full border whitespace-nowrap shrink-0',
        toneClasses[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </span>
  );
}
