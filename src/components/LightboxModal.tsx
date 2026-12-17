import { useEffect } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { PortfolioPhoto } from '../types/site';
import { buildWhatsAppUrl, formatEditorialCounter } from '../utils/studio';
import { parseVideoSource } from '../utils/videoMedia';
import { EditorialImage } from './EditorialImage';

interface LightboxModalProps {
  photos: readonly PortfolioPhoto[];
  activeIndex: number | null;
  whatsappNumber: string;
  protectImages?: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function LightboxModal({
  photos,
  activeIndex,
  whatsappNumber,
  protectImages = false,
  onClose,
  onPrev,
  onNext,
}: LightboxModalProps) {
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < photos.length;
  const currentPhoto = isOpen ? photos[activeIndex] : null;
  const parsedVideo =
    currentPhoto && currentPhoto.mediaType === 'video'
      ? parseVideoSource(currentPhoto.videoUrl)
      : null;

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowRight') {
        onNext();
      } else if (event.key === 'ArrowLeft') {
        onPrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, onNext, onPrev]);

  if (!isOpen || !currentPhoto || activeIndex === null) {
    return null;
  }

  const counterText = formatEditorialCounter(activeIndex, photos.length);
  const inquiryUrl = buildWhatsAppUrl(
    whatsappNumber,
    parsedVideo
      ? `Hola IMAG, me encantó el video "${currentPhoto.title}" (${currentPhoto.category}). Me gustaría cotizar una producción similar.`
      : `Hola IMAG, me encantó la fotografía "${currentPhoto.title}" (${currentPhoto.category}). Me gustaría cotizar una cobertura similar.`
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${parsedVideo ? 'Video' : 'Fotografía'} ${currentPhoto.title}`}
      className="fixed inset-0 z-50 flex flex-col bg-[#0A0A0A]/96 backdrop-blur-md"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-5 sm:px-8 py-5 border-b border-[#262626]/80 shrink-0">
        <span
          data-testid="lightbox-counter"
          className="text-xs tracking-[0.22em] text-[#A1A1AA] tabular-nums"
        >
          {counterText}
        </span>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar galería"
          className="inline-flex items-center justify-center h-11 w-11 border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E] hover:text-[#C8A97E] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
        >
          <X className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
        </button>
      </div>

      {/* Main Viewport */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center px-4 sm:px-16 py-6"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        {photos.length > 1 && (
          <button
            type="button"
            onClick={onPrev}
            aria-label="Elemento anterior"
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-10 inline-flex items-center justify-center h-11 w-11 sm:h-12 sm:w-12 bg-[#0A0A0A]/80 border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E] hover:text-[#C8A97E] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
          >
            <ChevronLeft className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
          </button>
        )}

        <figure className="max-h-full w-full max-w-5xl flex items-center justify-center">
          {parsedVideo && parsedVideo.embedUrl ? (
            <div className="w-full max-w-4xl aspect-video bg-black border border-[#262626] overflow-hidden">
              <iframe
                key={`${currentPhoto.id}-${parsedVideo.embedUrl}`}
                data-testid="lightbox-video-iframe"
                src={parsedVideo.embedUrl}
                title={currentPhoto.title}
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0"
              />
            </div>
          ) : parsedVideo && parsedVideo.directUrl ? (
            <div className="w-full max-w-4xl aspect-video bg-black border border-[#262626] overflow-hidden">
              <video
                key={`${currentPhoto.id}-${parsedVideo.directUrl}`}
                data-testid="lightbox-video-direct"
                src={parsedVideo.directUrl}
                poster={currentPhoto.imageUrl}
                controls
                autoPlay
                playsInline
                className="h-full w-full object-contain"
              />
            </div>
          ) : (
            <EditorialImage
              src={currentPhoto.imageUrl}
              alt={`${currentPhoto.title} — ${currentPhoto.category} en ${currentPhoto.location}`}
              edition={currentPhoto.edition}
              objectPosition={currentPhoto.objectPosition}
              protectImages={protectImages}
              loading="eager"
              fallbackLabel={currentPhoto.title}
              className="max-h-[68vh] sm:max-h-[72vh] w-auto max-w-full object-contain border border-[#262626]"
            />
          )}
        </figure>

        {photos.length > 1 && (
          <button
            type="button"
            onClick={onNext}
            aria-label="Siguiente elemento"
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-10 inline-flex items-center justify-center h-11 w-11 sm:h-12 sm:w-12 bg-[#0A0A0A]/80 border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E] hover:text-[#C8A97E] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
          >
            <ChevronRight className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Caption & Action Bar */}
      <div className="border-t border-[#262626]/80 px-5 sm:px-8 py-5 shrink-0">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl sm:text-2xl text-[#F5F5F0] font-normal">
              {currentPhoto.title}
            </h3>
            <div className="mt-1 flex items-center gap-2 text-xs text-[#A1A1AA]">
              {parsedVideo && (
                <>
                  <span className="text-[#C8A97E]">Video</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{currentPhoto.category}</span>
              <span aria-hidden="true">·</span>
              <span>{currentPhoto.location}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{currentPhoto.year}</span>
            </div>
          </div>

          <a
            href={inquiryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs tracking-[0.12em] uppercase text-[#C8A97E] hover:text-[#F5F5F0] transition-colors duration-200 whitespace-nowrap self-start sm:self-center"
          >
            <span>Cotizar estilo similar</span>
            <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
