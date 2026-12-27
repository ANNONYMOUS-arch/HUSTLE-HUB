import type React from 'react';

export interface AdminSectionHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function AdminSectionHeader({ title, description, action }: AdminSectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5E5E0]">
      <div className="min-w-0">
        <h1 className="font-heading text-xl font-bold text-[#0D0F12] tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-[#525866] max-w-3xl">{description}</p>
        )}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}
