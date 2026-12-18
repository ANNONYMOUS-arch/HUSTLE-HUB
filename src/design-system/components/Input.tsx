import React, { useId } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  error?: string;
  leftAdornment?: React.ReactNode;
  rightAdornment?: React.ReactNode;
}

export function Input({
  label,
  helperText,
  error,
  leftAdornment,
  rightAdornment,
  id,
  className = '',
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  return (
    <div className="w-full space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-[#0D0F12]">
        {label}
      </label>
      <div className="relative flex items-center">
        {leftAdornment && (
          <div className="absolute left-3 text-[#525866] pointer-events-none flex items-center">
            {leftAdornment}
          </div>
        )}
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          className={[
            'w-full min-h-[42px] bg-white text-sm text-[#0D0F12] placeholder:text-[#9CA3AF]',
            'rounded-[10px] border transition-colors duration-150',
            'focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60 focus:border-[#0D0F12]',
            leftAdornment && rightAdornment
              ? 'pl-10 pr-10'
              : leftAdornment
              ? 'pl-10 pr-3.5'
              : rightAdornment
              ? 'pl-3.5 pr-10'
              : 'px-3.5',
            error ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20' : 'border-[#E5E5E0]',
            'disabled:bg-[#F8F8F6] disabled:text-[#525866] disabled:cursor-not-allowed',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...rest}
        />
        {rightAdornment && (
          <div className="absolute right-3 flex items-center">{rightAdornment}</div>
        )}
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-[#DC2626]" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-[#525866]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  helperText?: string;
  error?: string;
  options: Array<{ value: string; label: string }>;
}

export function Select({
  label,
  helperText,
  error,
  options,
  id,
  className = '',
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className="w-full space-y-1.5">
      <label htmlFor={selectId} className="block text-sm font-medium text-[#0D0F12]">
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={Boolean(error)}
        className={[
          'w-full min-h-[42px] bg-white text-sm text-[#0D0F12] px-3.5',
          'rounded-[10px] border transition-colors duration-150',
          'focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60 focus:border-[#0D0F12]',
          error ? 'border-[#DC2626]' : 'border-[#E5E5E0]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error ? (
        <p className="text-xs text-[#DC2626]" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-[#525866]">{helperText}</p>
      ) : null}
    </div>
  );
}
