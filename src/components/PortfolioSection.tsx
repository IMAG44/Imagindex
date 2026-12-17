import { useEffect, useMemo, useState } from 'react';
import { Camera, Expand, Film, Play, Plus } from 'lucide-react';
import type {
  CardSurfaceStyle,
  PortfolioFilter,
  PortfolioGridStyle,
  PortfolioPhoto,
  SectionAlignStyle,
} from '../types/site';
import {
  filterPortfolioItems,
  getNextLightboxIndex,
  getPrevLightboxIndex,
} from '../utils/studio';
import {
  DEFAULT_PORTFOLIO_CATEGORIES,
  buildPortfolioFilterTabs,
  parseVideoSource,
} from '../utils/videoMedia';
import { EditorialImage } from './EditorialImage';
import { LightboxModal } from './LightboxModal';
import { ScrollReveal } from './ScrollReveal';
import { EditableText } from './editor/EditableText';

interface PortfolioSectionProps {
  kicker: string;
  heading: string;
  description: string;
  photos: readonly PortfolioPhoto[];
  categories?: readonly string[];
  whatsappNumber: string;
  gridStyle: PortfolioGridStyle;
  sectionAlign?: SectionAlignStyle;
  cardStyle?: CardSurfaceStyle;
  protectImages?: boolean;
  isEditing: boolean;
  onUpdateSectionCopy: (
    patch: Partial<{ kicker: string; heading: string; description: string }>
  ) => void;
  onEditPhoto: (photo: PortfolioPhoto) => void;
  onAddPhoto: () => void;
  onAddVideo?: () => void;
}

const ASYMMETRIC_COL_SPANS = [
  'md:col-span-5',
  'md:col-span-4',
  'md:col-span-3',
  'md:col-span-3',
  'md:col-span-5',
  'md:col-span-4',
  'md:col-span-4',
  'md:col-span-3',
  'md:col-span-5',
] as const;

export function PortfolioSection({
  kicker,
  heading,
  description,
  photos,
  categories = DEFAULT_PORTFOLIO_CATEGORIES,
  whatsappNumber,
  gridStyle,
  sectionAlign = 'left',
  cardStyle = 'bordered',
  protectImages = false,
  isEditing,
  onUpdateSectionCopy,
  onEditPhoto,
  onAddPhoto,
  onAddVideo,
}: PortfolioSectionProps) {
  const [activeFilter, setActiveFilter] = useState<PortfolioFilter>('Todo');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filterTabs = useMemo(
    () => buildPortfolioFilterTabs(photos, categories, isEditing),
    [photos, categories, isEditing]
  );

  useEffect(() => {
    if (activeFilter !== 'Todo' && !filterTabs.includes(activeFilter)) {
      setActiveFilter('Todo');
    }
  }, [activeFilter, filterTabs]);

  const visiblePhotos = useMemo(
    () => filterPortfolioItems(photos, activeFilter),
    [photos, activeFilter]
  );

  const handleFilterChange = (nextFilter: PortfolioFilter) => {
    setActiveFilter(nextFilter);
    setLightboxIndex(null);
  };

  const gridContainerClass =
    gridStyle === 'editorial2'
      ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
      : gridStyle === 'columns3'
        ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
        : 'grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6';

  return (
    <section
      id="portafolio"
      style={{
        backgroundColor: 'var(--imag-bg)',
        borderColor: 'var(--imag-border)',
      }}
      className="py-24 md:py-32 border-t"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        {/* Section Header + Category Filters */}
        <div
          className={
            sectionAlign === 'center'
              ? 'flex flex-col items-center text-center gap-7 mb-12 md:mb-16'
              : 'flex flex-col md:flex-row md:items-end justify-between gap-8 mb-12 md:mb-16'
          }
        >
          <div className={sectionAlign === 'center' ? 'max-w-2xl mx-auto' : 'max-w-xl'}>
            <EditableText
              as="p"
              value={kicker}
              isEditing={isEditing}
              label="etiqueta de portafolio"
              onChange={(val) => onUpdateSectionCopy({ kicker: val })}
              className="text-xs tracking-[0.22em] uppercase text-[var(--imag-accent)] mb-3"
            />
            <EditableText
              as="h2"
              value={heading}
              isEditing={isEditing}
              label="título de portafolio"
              onChange={(val) => onUpdateSectionCopy({ heading: val })}
              className="imag-display-heading text-[var(--imag-section-title-size)] text-[var(--imag-text)] leading-[1.08] [text-wrap:balance]"
            />
            <EditableText
              as="p"
              value={description}
              isEditing={isEditing}
              label="descripción de portafolio"
              multiline
              onChange={(val) => onUpdateSectionCopy({ description: val })}
              className="mt-4 text-sm sm:text-[15px] text-[var(--imag-muted)] leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filtrar portafolio por categoría"
              style={{ borderColor: 'var(--imag-border)' }}
              className="flex flex-wrap items-center gap-2 border-b pb-2"
            >
              {filterTabs.map((filter) => {
                const isActive = activeFilter === filter;
                const count =
                  filter === 'Todo'
                    ? photos.length
                    : photos.filter((item) => item.category === filter).length;

                return (
                  <button
                    key={filter}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleFilterChange(filter)}
                    style={{
                      backgroundColor: isActive ? 'var(--imag-surface)' : 'transparent',
                      borderColor: isActive ? 'var(--imag-accent)' : 'transparent',
                      color: isActive ? 'var(--imag-text)' : 'var(--imag-muted)',
                      borderRadius: 'var(--imag-radius)',
                    }}
                    className="relative px-4 py-2 text-xs sm:text-[13px] tracking-[0.08em] border transition-colors duration-200 whitespace-nowrap shrink-0 hover:text-[var(--imag-text)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--imag-accent)]"
                  >
                    <span>{filter}</span>
                    <span
                      style={{ color: isActive ? 'var(--imag-accent)' : 'var(--imag-muted)' }}
                      className="ml-2 text-[11px] tabular-nums opacity-80"
                    >
                      {String(count).padStart(2, '0')}
                    </span>
                  </button>
                );
              })}
            </div>

            {isEditing && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onAddPhoto}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs uppercase tracking-[0.1em] border border-[var(--imag-accent)] text-[var(--imag-accent)] hover:bg-[var(--imag-accent)] hover:text-[var(--imag-accent-ink)] transition-colors whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Agregar foto</span>
                </button>
                {onAddVideo && (
                  <button
                    type="button"
                    onClick={onAddVideo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs uppercase tracking-[0.1em] border border-[var(--imag-border)] text-[var(--imag-text)] hover:border-[var(--imag-accent)] hover:text-[var(--imag-accent)] transition-colors whitespace-nowrap"
                  >
                    <Film className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Agregar video</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Gallery Grid */}
        <div data-testid="portfolio-grid" className={gridContainerClass}>
          {visiblePhotos.map((photo, index) => {
            const colSpanClass =
              gridStyle === 'asymmetric'
                ? ASYMMETRIC_COL_SPANS[index % ASYMMETRIC_COL_SPANS.length]
                : '';
            const isVideoFacade =
              photo.mediaType === 'video' && Boolean(parseVideoSource(photo.videoUrl));

            return (
              <ScrollReveal
                key={photo.id}
                delayMs={Math.min(index * 40, 180)}
                className={`${colSpanClass} relative`}
              >
                <div
                  style={{
                    backgroundColor: 'var(--imag-surface)',
                    borderColor:
                      cardStyle === 'minimal' ? 'transparent' : 'var(--imag-border)',
                    borderRadius: 'var(--imag-radius)',
                    boxShadow: 'var(--imag-card-shadow)',
                  }}
                  className={`group relative w-full h-[360px] sm:h-[400px] lg:h-[430px] overflow-hidden border hover:border-[var(--imag-accent)] transition-all duration-300 ${
                    cardStyle === 'elevated' ? 'hover:-translate-y-1' : ''
                  }`}
                >
                  <button
                    type="button"
                    data-media-type={isVideoFacade ? 'video' : 'photo'}
                    onClick={() => (isEditing ? onEditPhoto(photo) : setLightboxIndex(index))}
                    aria-label={
                      isEditing
                        ? `Editar ${isVideoFacade ? 'video' : 'fotografía'} ${photo.title}`
                        : isVideoFacade
                          ? `Reproducir video ${photo.title}, categoría ${photo.category}`
                          : `Abrir fotografía ${photo.title}, categoría ${photo.category}`
                    }
                    className="relative block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]"
                  >
                    <EditorialImage
                      src={photo.imageUrl}
                      alt={`${photo.title} — ${photo.category}`}
                      edition={photo.edition}
                      loading="lazy"
                      objectPosition={photo.objectPosition}
                      protectImages={protectImages}
                      fallbackLabel={photo.title}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />

                    {/* Subtle Measured Bottom Scrim */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/90 via-[#0A0A0A]/25 to-transparent opacity-85 group-hover:opacity-95 transition-opacity duration-300"
                    />

                    {/* Editorial Play Button for Facade Embed Videos (Zero iframe on grid) */}
                    {isVideoFacade && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 flex items-center justify-center pointer-events-none"
                      >
                        <span className="h-16 w-16 rounded-full bg-[#0A0A0A]/75 backdrop-blur-sm border border-[#C8A97E] text-[#F5F5F0] flex items-center justify-center transition-transform duration-300 group-hover:scale-105 group-hover:bg-[#C8A97E] group-hover:text-[#0A0A0A]">
                          <Play className="h-6 w-6 ml-0.5 fill-current" />
                        </span>
                      </span>
                    )}

                    {/* Top-Right Affordance */}
                    {isEditing ? (
                      <span className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] bg-[#0A0A0A]/85 border border-[#C8A97E] text-[#F5F5F0]">
                        {isVideoFacade ? (
                          <Film className="h-3.5 w-3.5 text-[#C8A97E]" aria-hidden="true" />
                        ) : (
                          <Camera className="h-3.5 w-3.5 text-[#C8A97E]" aria-hidden="true" />
                        )}
                        <span>{isVideoFacade ? 'Editar video' : 'Cambiar foto'}</span>
                      </span>
                    ) : !isVideoFacade ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-4 right-4 h-9 w-9 flex items-center justify-center bg-[#0A0A0A]/65 border border-[#F5F5F0]/20 text-[#F5F5F0] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200"
                      >
                        <Expand className="h-4 w-4 stroke-[1.5]" />
                      </span>
                    ) : null}

                    {/* Clean Unboxed Metadata Caption */}
                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                      <h3 className="font-editorial text-xl sm:text-2xl font-normal text-[#F5F5F0] leading-snug truncate">
                        {photo.title}
                      </h3>
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-[#A1A1AA] min-w-0">
                        {isVideoFacade && (
                          <>
                            <span className="text-[#F5F5F0] shrink-0">Film</span>
                            <span aria-hidden="true" className="shrink-0">
                              ·
                            </span>
                          </>
                        )}
                        <span className="text-[#C8A97E] shrink-0">{photo.category}</span>
                        <span aria-hidden="true" className="shrink-0">
                          ·
                        </span>
                        <span className="truncate">{photo.location}</span>
                        <span aria-hidden="true" className="shrink-0">
                          ·
                        </span>
                        <span className="tabular-nums shrink-0">{photo.year}</span>
                      </div>
                    </div>
                  </button>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>

      {/* Fullscreen Lightbox Modal (Photo + On-Click Facade Video Embed) */}
      <LightboxModal
        photos={visiblePhotos}
        activeIndex={lightboxIndex}
        whatsappNumber={whatsappNumber}
        protectImages={protectImages}
        onClose={() => setLightboxIndex(null)}
        onPrev={() =>
          setLightboxIndex((prev) =>
            prev === null ? null : getPrevLightboxIndex(prev, visiblePhotos.length)
          )
        }
        onNext={() =>
          setLightboxIndex((prev) =>
            prev === null ? null : getNextLightboxIndex(prev, visiblePhotos.length)
          )
        }
      />
    </section>
  );
}
