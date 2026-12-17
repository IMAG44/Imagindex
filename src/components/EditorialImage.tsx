import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
  edition?: 'color' | 'monochrome';
  objectPosition?: string;
  loading?: 'eager' | 'lazy';
  fallbackLabel?: string;
  protectImages?: boolean;
}

export function EditorialImage({
  src,
  alt,
  className = '',
  edition = 'color',
  objectPosition,
  loading = 'lazy',
  fallbackLabel,
  protectImages = false,
}: EditorialImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(loading === 'eager' ? src : null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (loading === 'eager') {
      setLoadedSrc(src);
      return;
    }
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoadedSrc(src);
    }
  }, [src, loading]);

  if (failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1A1917] via-[#141414] to-[#0A0A0A] text-[#A1A1AA] ${className}`}
      >
        <Camera className="h-6 w-6 text-[#C8A97E]/60 mb-3 stroke-[1.25]" aria-hidden="true" />
        <span className="font-serif text-sm tracking-wide text-[#F5F5F0]/75 px-4 text-center">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  const isLoaded = loading === 'eager' || loadedSrc === src;
  const blurUpClass =
    loading === 'lazy'
      ? isLoaded
        ? 'transition-[filter,opacity,transform] duration-500 ease-out blur-0 opacity-100'
        : 'transition-[filter,opacity,transform] duration-500 ease-out blur-[6px] opacity-80'
      : '';
  const monochromeClass =
    edition === 'monochrome' ? 'grayscale contrast-[1.08] brightness-[0.96]' : '';
  const protectionClass = protectImages ? 'select-none' : '';

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={protectImages ? false : undefined}
      onContextMenu={protectImages ? (e) => e.preventDefault() : undefined}
      onDragStart={protectImages ? (e) => e.preventDefault() : undefined}
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
      style={objectPosition ? { objectPosition } : undefined}
      className={`${className} ${blurUpClass} ${monochromeClass} ${protectionClass}`.trim()}
    />
  );
}
