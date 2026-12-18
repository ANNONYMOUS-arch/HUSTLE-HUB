import React from 'react';

export function Logo({
  inverted = false,
  className = '',
}: {
  inverted?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="28"
          height="28"
          rx="7"
          fill={inverted ? '#FFFFFF' : '#101828'}
        />
        <path
          d="M8.5 8.5V19.5M19.5 8.5V19.5M8.5 14H19.5"
          stroke={inverted ? '#101828' : '#FFFFFF'}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <rect
          x="12"
          y="12"
          width="4"
          height="4"
          rx="1"
          fill="#10B981"
        />
      </svg>
      <span
        className={`font-heading text-base font-extrabold tracking-tight ${
          inverted ? 'text-white' : 'text-[#101828]'
        }`}
      >
        HUSTLE HUB
      </span>
    </span>
  );
}
