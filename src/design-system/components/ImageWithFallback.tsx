import React, { useState } from 'react';
import { Layers } from 'lucide-react';

export interface ImageWithFallbackProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
  aspectClassName?: string;
}

export function ImageWithFallback({
  src,
  alt,
  fallbackTitle,
  aspectClassName = 'aspect-video',
  className = '',
  ...rest
}: ImageWithFallbackProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F1F5F9] to-[#E2E8F0] border border-[#E5E7EB] text-[#475467] p-6 ${aspectClassName} ${className}`}
      >
        <Layers className="w-8 h-8 text-[#101828] mb-2" aria-hidden="true" />
        <span className="text-sm font-medium text-[#101828] text-center">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
      {...rest}
    />
  );
}
