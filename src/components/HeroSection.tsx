import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUpRight, Camera } from 'lucide-react';
import type { HeroLayoutStyle, HeroOverlayStyle } from '../types/site';
import { buildWhatsAppUrl } from '../utils/studio';
import {
  parseVideoSource,
  shouldPreferHeroPosterFallback,
} from '../utils/videoMedia';
import { EditorialImage } from './EditorialImage';
import { EditableText } from './editor/EditableText';

interface HeroSectionProps {
  kicker: string;
  title: string;
  subtitle: string;
  location: string;
  imageUrl: string;
  imageAlt: string;
  objectPosition?: string;
  videoEnabled?: boolean;
  videoUrl?: string;
  protectImages?: boolean;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  whatsappNumber: string;
  whatsappMessage: string;
  layoutStyle: HeroLayoutStyle;
  overlayStyle?: HeroOverlayStyle;
  isEditing: boolean;
  onUpdateHero: (patch: Partial<{ kicker: string; title: string; subtitle: string }>) => void;
  onUpdateLocation: (location: string) => void;
  onEditHeroPhoto: () => void;
}

export function HeroSection({
  kicker,
  title,
  subtitle,
  location,
  imageUrl,
  imageAlt,
  objectPosition,
  videoEnabled = false,
  videoUrl,
  protectImages = false,
  primaryCtaLabel,
  secondaryCtaLabel,
  whatsappNumber,
  whatsappMessage,
  layoutStyle,
  overlayStyle = 'editorial',
  isEditing,
  onUpdateHero,
  onUpdateLocation,
  onEditHeroPhoto,
}: HeroSectionProps) {
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, whatsappMessage);
  const parsedHeroVideo = useMemo(
    () => (videoEnabled ? parseVideoSource(videoUrl) : null),
    [videoEnabled, videoUrl]
  );
  const [preferPosterOnly, setPreferPosterOnly] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setPreferPosterOnly(shouldPreferHeroPosterFallback());
  }, []);

  useEffect(() => {
    setVideoReady(false);
    setVideoFailed(false);
  }, [videoEnabled, videoUrl]);

  const showHeroVideo = Boolean(parsedHeroVideo && !preferPosterOnly && !videoFailed);

  const renderHeroVideoLayer = (resolvedPosition: string) => {
    if (!showHeroVideo || !parsedHeroVideo) return null;

    if (parsedHeroVideo.provider === 'direct' && parsedHeroVideo.directUrl) {
      return (
        <video
          key={parsedHeroVideo.directUrl}
          data-testid="hero-bg-video"
          src={parsedHeroVideo.directUrl}
          poster={imageUrl}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
          style={{ objectPosition: resolvedPosition }}
          className={`absolute inset-0 h-full w-full object-cover pointer-events-none transition-opacity duration-700 ${
            videoReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      );
    }

    if (parsedHeroVideo.backgroundEmbedUrl) {
      return (
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none"
        >
          <iframe
            key={parsedHeroVideo.backgroundEmbedUrl}
            data-testid="hero-bg-video-iframe"
            src={parsedHeroVideo.backgroundEmbedUrl}
            title="Video de fondo editorial IMAG"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            tabIndex={-1}
            onLoad={() => setVideoReady(true)}
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 min-w-full min-h-full w-[177.78vh] h-[56.25vw] border-0 pointer-events-none transition-opacity duration-700 ${
              videoReady ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      );
    }

    return null;
  };

  if (layoutStyle === 'split') {
    const splitPosition = objectPosition || '62% center';
    return (
      <section
        id="inicio"
        style={{ backgroundColor: 'var(--imag-bg)', color: 'var(--imag-text)' }}
        className={`relative min-h-[88vh] w-full flex flex-col justify-between overflow-hidden ${
          !isEditing ? 'pt-20' : ''
        }`}
      >
        <div className="w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-14 lg:py-20 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <EditableText
              as="p"
              value={kicker}
              isEditing={isEditing}
              label="etiqueta superior"
              onChange={(val) => onUpdateHero({ kicker: val })}
              className="text-[11px] sm:text-xs font-medium tracking-[0.28em] uppercase text-[var(--imag-accent)] mb-6"
            />
            <EditableText
              as="h1"
              value={title}
              isEditing={isEditing}
              label="título principal"
              multiline
              onChange={(val) => onUpdateHero({ title: val })}
              className="imag-display-heading text-[clamp(2.2rem,4.5vw,3.9rem)] leading-[1.08] text-[var(--imag-text)] [text-wrap:balance]"
            />
            <EditableText
              as="p"
              value={subtitle}
              isEditing={isEditing}
              label="subtítulo"
              multiline
              onChange={(val) => onUpdateHero({ subtitle: val })}
              className="mt-6 text-base sm:text-lg text-[var(--imag-muted)] font-light leading-relaxed max-w-xl"
            />
            <div className="mt-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  backgroundColor: 'var(--imag-accent)',
                  color: 'var(--imag-accent-ink)',
                  borderRadius: 'var(--imag-radius)',
                }}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-xs sm:text-[13px] font-medium tracking-[0.12em] uppercase hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>{primaryCtaLabel}</span>
                <ArrowUpRight className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              </a>
              <a
                href="#portafolio"
                style={{
                  borderColor: 'var(--imag-border)',
                  color: 'var(--imag-text)',
                  borderRadius: 'var(--imag-radius)',
                }}
                className="inline-flex items-center justify-center px-7 py-3.5 text-xs sm:text-[13px] font-medium tracking-[0.12em] uppercase border hover:border-[var(--imag-accent)] hover:text-[var(--imag-accent)] transition-colors whitespace-nowrap"
              >
                {secondaryCtaLabel}
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[380px] lg:min-h-[540px] overflow-hidden border border-[var(--imag-border)]">
            <EditorialImage
              src={imageUrl}
              alt={imageAlt}
              loading="eager"
              objectPosition={splitPosition}
              protectImages={protectImages}
              className="h-full w-full object-cover"
            />
            {renderHeroVideoLayer(splitPosition)}
            {isEditing && (
              <button
                type="button"
                onClick={onEditHeroPhoto}
                className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] bg-[#0A0A0A]/90 border border-[#C8A97E] text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cambiar foto</span>
              </button>
            )}
          </div>
        </div>

        <div className="w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pb-8 pt-2">
          <div
            style={{ borderColor: 'var(--imag-border)', color: 'var(--imag-muted)' }}
            className="border-t pt-5 pr-16 sm:pr-44 flex items-center justify-between gap-4 text-xs"
          >
            <EditableText
              as="p"
              value={location}
              isEditing={isEditing}
              label="ubicación"
              onChange={onUpdateLocation}
              className="tracking-wide truncate"
            />
            <a
              href="#portafolio"
              aria-label="Desplazar hacia el portafolio"
              className="hidden sm:inline-flex items-center gap-2 hover:text-[var(--imag-accent)] transition-colors whitespace-nowrap shrink-0"
            >
              <span className="tracking-[0.14em] uppercase text-[11px]">Explorar archivo</span>
              <ArrowDown className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    );
  }

  const isCentered = layoutStyle === 'center';
  const fullPosition = objectPosition || (isCentered ? 'center center' : '66% center');
  const primaryOverlayClass =
    overlayStyle === 'dramatic'
      ? isCentered
        ? 'absolute inset-0 bg-gradient-to-b from-black/88 via-black/72 to-black/95'
        : 'absolute inset-0 bg-gradient-to-r from-black/95 via-black/78 to-black/35'
      : overlayStyle === 'luminous'
        ? isCentered
          ? 'absolute inset-0 bg-gradient-to-b from-[#0A0A0A]/68 via-[#0A0A0A]/52 to-[#0A0A0A]/82'
          : 'absolute inset-0 bg-gradient-to-r from-[#0A0A0A]/80 via-[#0A0A0A]/55 to-[#0A0A0A]/15'
        : overlayStyle === 'vignette'
          ? 'absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(10,10,10,0.45)_0%,rgba(10,10,10,0.92)_100%)]'
          : isCentered
            ? 'absolute inset-0 bg-gradient-to-b from-[#0A0A0A]/80 via-[#0A0A0A]/65 to-[#0A0A0A]/92'
            : 'absolute inset-0 bg-gradient-to-r from-[#0A0A0A]/92 via-[#0A0A0A]/68 to-[#0A0A0A]/25';

  return (
    <section
      id="inicio"
      style={{ backgroundColor: 'var(--imag-bg)' }}
      className="relative min-h-[92vh] w-full flex flex-col justify-between overflow-hidden"
    >
      {/* Background Editorial Photography + Optional Looping Hero Video */}
      <div className="absolute inset-0">
        <EditorialImage
          src={imageUrl}
          alt={imageAlt}
          loading="eager"
          objectPosition={fullPosition}
          protectImages={protectImages}
          className="h-full w-full object-cover scale-[1.01]"
        />
        {renderHeroVideoLayer(fullPosition)}
        <div aria-hidden="true" className={primaryOverlayClass} />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-transparent to-[#0A0A0A]/45"
        />
      </div>

      {/* One-Click Hero Photo Change Button in Edit Mode */}
      {isEditing && (
        <div className="relative z-20 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pt-5 flex justify-end">
          <button
            type="button"
            onClick={onEditHeroPhoto}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium tracking-[0.1em] uppercase bg-[#0A0A0A]/85 backdrop-blur-md border border-[#C8A97E] text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cambiar foto de portada</span>
          </button>
        </div>
      )}

      {!isEditing && <div className="h-20" aria-hidden="true" />}

      {/* Main Editorial Content */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-14 md:py-20">
        <div className={isCentered ? 'max-w-3xl mx-auto text-center' : 'max-w-2xl'}>
          <EditableText
            as="p"
            value={kicker}
            isEditing={isEditing}
            label="etiqueta superior"
            onChange={(val) => onUpdateHero({ kicker: val })}
            className="text-[11px] sm:text-xs font-medium tracking-[0.28em] uppercase text-[var(--imag-accent)] mb-6"
          />

          <EditableText
            as="h1"
            value={title}
            isEditing={isEditing}
            label="título principal"
            multiline
            onChange={(val) => onUpdateHero({ title: val })}
            className="imag-display-heading text-[var(--imag-hero-title-size)] leading-[1.07] text-[#F5F5F0] [text-wrap:balance]"
          />

          <EditableText
            as="p"
            value={subtitle}
            isEditing={isEditing}
            label="subtítulo"
            multiline
            onChange={(val) => onUpdateHero({ subtitle: val })}
            className={`mt-6 text-base sm:text-lg text-[#F5F5F0]/80 font-light leading-relaxed max-w-xl ${
              isCentered ? 'mx-auto' : ''
            }`}
          />

          <div
            className={`mt-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 ${
              isCentered ? 'justify-center' : ''
            }`}
          >
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                backgroundColor: 'var(--imag-accent)',
                color: 'var(--imag-accent-ink)',
                borderRadius: 'var(--imag-radius)',
              }}
              className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-xs sm:text-[13px] font-medium tracking-[0.12em] uppercase hover:opacity-90 transition-opacity duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowUpRight className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
            </a>

            <a
              href="#portafolio"
              style={{ borderRadius: 'var(--imag-radius)' }}
              className="inline-flex items-center justify-center px-7 py-3.5 text-xs sm:text-[13px] font-medium tracking-[0.12em] uppercase border border-[#F5F5F0]/35 text-[#F5F5F0] hover:border-[var(--imag-accent)] hover:text-[var(--imag-accent)] bg-[#0A0A0A]/30 backdrop-blur-[2px] transition-colors duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]"
            >
              {secondaryCtaLabel}
            </a>
          </div>
        </div>
      </div>

      {/* Quiet Editorial Bottom Footnote */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pb-8 pt-4">
        <div className="border-t border-[#F5F5F0]/15 pt-5 pr-16 sm:pr-44 flex items-center justify-between gap-4 text-xs text-[#A1A1AA]">
          <EditableText
            as="p"
            value={location}
            isEditing={isEditing}
            label="ubicación"
            onChange={onUpdateLocation}
            className="tracking-wide truncate"
          />
          <a
            href="#portafolio"
            aria-label="Desplazar hacia el portafolio"
            className="hidden sm:inline-flex items-center gap-2 text-[#F5F5F0]/75 hover:text-[var(--imag-accent)] transition-colors duration-200 whitespace-nowrap shrink-0"
          >
            <span className="tracking-[0.14em] uppercase text-[11px]">Explorar archivo</span>
            <ArrowDown className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
