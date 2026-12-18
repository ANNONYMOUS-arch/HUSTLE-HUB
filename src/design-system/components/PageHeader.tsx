import React from 'react';

export interface PageHeaderProps {
  title: string;
  description?: string;
  kicker?: string;
  action?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  kicker,
  action,
  className = '',
}: PageHeaderProps) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 ${className}`}>
      <div className="space-y-1.5">
        {kicker && <p className="text-xs font-medium text-[#065F46]">{kicker}</p>}
        <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#101828]">{title}</h2>
        {description && <p className="text-sm text-[#667085] max-w-2xl">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
