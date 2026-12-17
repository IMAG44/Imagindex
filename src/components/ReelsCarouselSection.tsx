import { useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Play, Plus, X } from 'lucide-react';
import type {
  CardSurfaceStyle,
  ReelItem,
  ReelsSectionConfig,
  SectionAlignStyle,
} from '../types/site';
import { parseVideoSource } from '../utils/videoMedia';
import { EditorialImage } from './EditorialImage';
import { EditableText } from './editor/EditableText';

interface ReelsCarouselSectionProps {
  section: ReelsSectionConfig;
  sectionAlign?: SectionAlignStyle;
  cardStyle?: CardSurfaceStyle;
  protectImages?: boolean;
  isEditing: boolean;
  onUpdateCopy: (patch: Partial<Pick<ReelsSectionConfig, 'kicker' | 'heading' | 'description'>>) => void;
  onEditReelPoster?: (reel: ReelItem) => void;
  onAddReel?: () => void;
}

export function ReelsCarouselSection({
  section,
  sectionAlign = 'left',
  cardStyle = 'bordered',
  protectImages = false,
  isEditing,
  onUpdateCopy,
  onEditReelPoster,
  onAddReel,
}: ReelsCarouselSectionProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeReelId, setActiveReelId] = useState<string | null>(null);

  if (!section.enabled) return null;

  const scrollTrack = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section
      id="reels"
      data-testid="reels-carousel-section"
      style={{
        backgroundColor: 'var(--imag-bg)',
        borderColor: 'var(--imag-border)',
      }}
      className="py-24 md:py-28 border-t"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        {/* Section Header + Scroll Arrows */}
        <div
          className={
            sectionAlign === 'center'
              ? 'flex flex-col items-center text-center gap-6 mb-12'
              : 'flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12'
          }
        >
          <div className={sectionAlign === 'center' ? 'max-w-2xl mx-auto' : 'max-w-xl'}>
            <EditableText
              as="p"
              value={section.kicker}
              isEditing={isEditing}
              label="etiqueta de reels"
              onChange={(val) => onUpdateCopy({ kicker: val })}
              className="text-xs tracking-[0.22em] uppercase text-[var(--imag-accent)] mb-3"
            />
            <EditableText
              as="h2"
              value={section.heading}
              isEditing={isEditing}
              label="título de reels"
              onChange={(val) => onUpdateCopy({ heading: val })}
              className="imag-display-heading text-[var(--imag-section-title-size)] text-[var(--imag-text)] leading-[1.08] [text-wrap:balance]"
            />
            <EditableText
              as="p"
              value={section.description}
              isEditing={isEditing}
              label="descripción de reels"
              multiline
              onChange={(val) => onUpdateCopy({ description: val })}
              className="mt-4 text-sm sm:text-[15px] text-[var(--imag-muted)] leading-relaxed"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isEditing && onAddReel && (
              <button
                type="button"
                onClick={onAddReel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs uppercase tracking-[0.1em] border border-[var(--imag-accent)] text-[var(--imag-accent)] hover:bg-[var(--imag-accent)] hover:text-[var(--imag-accent-ink)] transition-colors whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Agregar reel</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => scrollTrack(-1)}
              aria-label="Desplazar reels a la izquierda"
              style={{ borderColor: 'var(--imag-border)', borderRadius: 'var(--imag-radius)' }}
              className="inline-flex h-10 w-10 items-center justify-center border text-[var(--imag-text)] hover:border-[var(--imag-accent)] hover:text-[var(--imag-accent)] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack(1)}
              aria-label="Desplazar reels a la derecha"
              style={{ borderColor: 'var(--imag-border)', borderRadius: 'var(--imag-radius)' }}
              className="inline-flex h-10 w-10 items-center justify-center border text-[var(--imag-text)] hover:border-[var(--imag-accent)] hover:text-[var(--imag-accent)] transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Horizontal 9:16 Scroll-Snap Track */}
        <div
          ref={trackRef}
          data-testid="reels-track"
          className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory scroll-smooth [scrollbar-width:thin]"
        >
          {section.items.map((reel) => {
            const parsedVideo = parseVideoSource(reel.videoUrl);
            const isPlaying = activeReelId === reel.id && Boolean(parsedVideo);

            return (
              <article
                key={reel.id}
                data-testid="reel-card"
                style={{
                  backgroundColor: 'var(--imag-surface)',
                  borderColor:
                    cardStyle === 'minimal' ? 'transparent' : 'var(--imag-border)',
                  borderRadius: 'var(--imag-radius)',
                  boxShadow: 'var(--imag-card-shadow)',
                }}
                className="group relative shrink-0 w-[252px] sm:w-[276px] lg:w-[294px] aspect-[9/16] snap-start overflow-hidden border hover:border-[var(--imag-accent)] transition-colors duration-300"
              >
                {isPlaying && parsedVideo ? (
                  <div className="relative h-full w-full bg-black">
                    {parsedVideo.provider === 'direct' && parsedVideo.directUrl ? (
                      <video
                        data-testid="reel-active-video"
                        src={parsedVideo.directUrl}
                        poster={reel.posterUrl}
                        controls
                        autoPlay
                        loop
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    ) : parsedVideo.embedUrl ? (
                      <iframe
                        data-testid="reel-active-iframe"
                        src={parsedVideo.embedUrl}
                        title={reel.title}
                        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                        className="h-full w-full border-0"
                      />
                    ) : null}

                    <button
                      type="button"
                      onClick={() => setActiveReelId(null)}
                      aria-label={`Cerrar reel ${reel.title}`}
                      className="absolute top-3 right-3 z-20 inline-flex h-9 w-9 items-center justify-center bg-[#0A0A0A]/85 border border-[#C8A97E] text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="relative h-full w-full">
                    <EditorialImage
                      src={reel.posterUrl}
                      alt={`${reel.title} — Reel ${reel.category}`}
                      loading="lazy"
                      protectImages={protectImages}
                      fallbackLabel={reel.title}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/92 via-[#0A0A0A]/25 to-[#0A0A0A]/20"
                    />

                    {/* Play Trigger (or Edit Poster if no video URL yet in edit mode) */}
                    <button
                      type="button"
                      onClick={() => {
                        if (parsedVideo) {
                          setActiveReelId(reel.id);
                        } else if (isEditing && onEditReelPoster) {
                          onEditReelPoster(reel);
                        }
                      }}
                      aria-label={
                        parsedVideo
                          ? `Reproducir reel ${reel.title}`
                          : `Configurar reel ${reel.title}`
                      }
                      className="absolute inset-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]"
                    >
                      <span className="h-14 w-14 rounded-full bg-[#0A0A0A]/75 backdrop-blur-sm border border-[#C8A97E] text-[#F5F5F0] flex items-center justify-center transition-transform duration-200 group-hover:scale-105 group-hover:bg-[#C8A97E] group-hover:text-[#0A0A0A]">
                        <Play className="h-5 w-5 ml-0.5 fill-current" aria-hidden="true" />
                      </span>
                    </button>

                    {isEditing && onEditReelPoster && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onEditReelPoster(reel);
                        }}
                        className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.1em] bg-[#0A0A0A]/85 border border-[#C8A97E] text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
                      >
                        <Camera className="h-3 w-3" aria-hidden="true" />
                        <span>Portada</span>
                      </button>
                    )}

                    {/* Clean Unboxed Metadata Caption */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5">
                      <h3 className="font-editorial text-xl font-normal text-[#F5F5F0] leading-snug truncate">
                        {reel.title}
                      </h3>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[#A1A1AA]">
                        <span className="text-[#C8A97E] truncate">{reel.category}</span>
                        {reel.durationLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums shrink-0">{reel.durationLabel}</span>
                          </>
                        )}
                        {!parsedVideo && isEditing && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#F5F5F0]/70 truncate">Sin enlace de video</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
