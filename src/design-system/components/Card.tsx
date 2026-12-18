import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  elevated?: boolean;
  tone?: 'surface' | 'dark';
}

const paddingClasses = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

const toneClasses = {
  surface: 'bg-white border-[#E5E5E0]',
  dark: 'bg-[#0D0F12] border-[#0D0F12] text-white',
};

export function Card({
  padding = 'md',
  elevated = false,
  tone = 'surface',
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={[
        'rounded-[18px] border',
        toneClasses[tone],
        elevated ? 'shadow-[0_10px_30px_-10px_rgba(13,15,18,0.08),0_2px_6px_-2px_rgba(13,15,18,0.04)]' : 'shadow-[0_2px_10px_rgba(13,15,18,0.03)]',
        paddingClasses[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className = '',
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5E5E0] ${className}`}>
      <div className="space-y-1">
        <h3 className="text-base font-bold text-[#0D0F12] font-heading">{title}</h3>
        {description && <p className="text-sm text-[#525866]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`pt-4 ${className}`}>{children}</div>;
}

export function CardFooter({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`pt-4 mt-4 border-t border-[#E5E5E0] flex items-center justify-between gap-3 ${className}`}>
      {children}
    </div>
  );
}
