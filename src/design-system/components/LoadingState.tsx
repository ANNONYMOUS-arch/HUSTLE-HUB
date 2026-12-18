import React from 'react';

export interface LoadingStateProps {
  rows?: number;
  label?: string;
  className?: string;
}

export function LoadingState({
  rows = 4,
  label = 'Loading workspace preview',
  className = '',
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={`bg-white rounded-[12px] border border-[#E5E7EB] p-6 space-y-4 ${className}`}
    >
      <div className="h-5 w-48 bg-[#E5E7EB]/80 rounded-[6px] animate-pulse" />
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="h-10 w-full bg-[#F1F5F9] rounded-[8px] animate-pulse"
          />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
