import { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function MediaImage({ src, alt, className = '', fallbackLabel }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EEF2F5] to-[#E2E8EE] text-[#475569] ${className}`}
        role="img"
        aria-label={alt}
      >
        <BookOpen className="h-7 w-7 mb-2 text-[#0F766E]" />
        {fallbackLabel && <span className="text-xs font-medium tracking-wide">{fallbackLabel}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
