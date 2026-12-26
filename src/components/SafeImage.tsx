import { useState } from 'react';
import { Building2 } from 'lucide-react';

export function SafeImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
}: {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#314E52] to-[#223437] text-[#F5EEDC]/70 ${className}`}
      >
        <Building2 className="h-8 w-8 mb-2 opacity-60" strokeWidth={1.3} />
        <span className="text-xs px-4 text-center line-clamp-2 opacity-80">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
