import React from 'react';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`bg-white rounded-[12px] border border-[#E5E7EB] p-8 sm:p-10 text-center flex flex-col items-center justify-center space-y-3 ${className}`}
    >
      <div className="w-11 h-11 rounded-[10px] bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-center text-[#667085]">
        {icon || <Inbox className="w-5 h-5" aria-hidden="true" />}
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="font-heading text-base font-semibold text-[#101828]">{title}</h3>
        <p className="text-sm text-[#667085] leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
