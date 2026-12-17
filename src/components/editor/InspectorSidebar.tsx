import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Film,
  LayoutGrid,
  Loader2,
  Palette,
  Plus,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { EDITORIAL_PALETTES } from '../../data/templates';
import type {
  BeforeAfterSectionConfig,
  BodyFontId,
  CornerRadiusStyle,
  DisplayFontId,
  EditorDocument,
  HeroLayoutStyle,
  PortfolioGridStyle,
  PortfolioPhoto,
  ReelItem,
  ReelsSectionConfig,
  SectionVisibility,
  SiteConfig,
  SiteMediaSettings,
  SiteTheme,
} from '../../types/site';
import {
  parseVideoSource,
  resolveBeforeAfterSection,
  resolvePortfolioCategories,
  resolveReelsSection,
} from '../../utils/videoMedia';
import { EditorialImage } from '../EditorialImage';

interface InspectorSidebarProps {
  doc: EditorDocument;
  mediaSettings: SiteMediaSettings;
  onUpdateConfig: (updater: (prev: SiteConfig) => SiteConfig) => void;
  onUpdateMediaSettings: (patch: Partial<SiteMediaSettings>) => void;
  onApplyWatermarkToGallery?: () => Promise<void> | void;
  isApplyingWatermark?: boolean;
  onUpdateTheme: (patch: Partial<SiteTheme>) => void;
  onUpdateSections: (patch: Partial<SectionVisibility>) => void;
  onOpenTemplates: () => void;
  onEditHeroPhoto: () => void;
  onEditPortfolioPhoto: (photo: PortfolioPhoto) => void;
  onAddPortfolioPhoto: () => void;
  onAddPortfolioVideo: () => void;
  onDeletePortfolioPhoto: (id: string) => void;
  onMovePortfolioPhoto: (id: string, direction: -1 | 1) => void;
  onEditReelPoster: (reel: ReelItem) => void;
  onEditBeforeAfterPhoto: (slot: 'before' | 'after') => void;
}

type InspectorTab = 'texts' | 'photos' | 'style';

const DISPLAY_FONTS: readonly DisplayFontId[] = [
  'Cormorant Garamond',
  'Playfair Display',
  'Bodoni Moda',
  'Cinzel',
];

const BODY_FONTS: readonly BodyFontId[] = ['Plus Jakarta Sans', 'DM Sans'];

export function InspectorSidebar({
  doc,
  mediaSettings,
  onUpdateConfig,
  onUpdateMediaSettings,
  onApplyWatermarkToGallery,
  isApplyingWatermark = false,
  onUpdateTheme,
  onUpdateSections,
  onOpenTemplates,
  onEditHeroPhoto,
  onEditPortfolioPhoto,
  onAddPortfolioPhoto,
  onAddPortfolioVideo,
  onDeletePortfolioPhoto,
  onMovePortfolioPhoto,
  onEditReelPoster,
  onEditBeforeAfterPhoto,
}: InspectorSidebarProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('texts');
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const { config, theme, sections } = doc;

  const categories = resolvePortfolioCategories(config);
  const reelsSection = resolveReelsSection(config);
  const beforeAfterSection = resolveBeforeAfterSection(config);
  const parsedHeroVideo = config.hero.videoEnabled
    ? parseVideoSource(config.hero.videoUrl)
    : null;

  const handleUpdateReels = (updater: (prev: ReelsSectionConfig) => ReelsSectionConfig) => {
    onUpdateConfig((prev) => ({
      ...prev,
      reelsSection: updater(resolveReelsSection(prev)),
    }));
  };

  const handleUpdateBeforeAfter = (patch: Partial<BeforeAfterSectionConfig>) => {
    onUpdateConfig((prev) => ({
      ...prev,
      beforeAfterSection: {
        ...resolveBeforeAfterSection(prev),
        ...patch,
      },
    }));
  };

  const handleAddCategory = () => {
    const clean = newCategoryInput.trim().slice(0, 36);
    if (!clean || clean.toLowerCase() === 'todo') return;
    if (categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setNewCategoryInput('');
      return;
    }
    onUpdateConfig((prev) => ({
      ...prev,
      portfolioCategories: [...resolvePortfolioCategories(prev), clean],
    }));
    setNewCategoryInput('');
  };

  const handleRemoveCategory = (catToRemove: string) => {
    const inUse = config.portfolio.some((p) => p.category === catToRemove);
    if (inUse || categories.length <= 1) return;
    onUpdateConfig((prev) => ({
      ...prev,
      portfolioCategories: resolvePortfolioCategories(prev).filter((c) => c !== catToRemove),
    }));
  };

  return (
    <aside
      aria-label="Panel inspector de IMAG Studio"
      className="w-full lg:w-[320px] shrink-0 bg-[#0D0D0D] border-t lg:border-t-0 lg:border-l border-[#262626] flex flex-col lg:h-[calc(100vh-56px)] lg:sticky lg:top-14"
    >
      {/* Inspector Tabs */}
      <div
        role="tablist"
        aria-label="Herramientas de edición"
        className="grid grid-cols-3 border-b border-[#262626] shrink-0"
      >
        {[
          { id: 'texts' as const, label: 'Textos', icon: Type },
          { id: 'photos' as const, label: 'Fotos', icon: Camera },
          { id: 'style' as const, label: 'Estilo', icon: Palette },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3.5 px-2 inline-flex items-center justify-center gap-1.5 text-xs tracking-[0.08em] uppercase border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#C8A97E] text-[#F5F5F0] bg-[#141414]'
                  : 'border-transparent text-[#A1A1AA] hover:text-[#F5F5F0]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* TAB 1: TEXTS & BRAND */}
        {activeTab === 'texts' && (
          <>
            <p className="text-[11px] leading-relaxed text-[#A1A1AA] bg-[#141414] border border-[#262626] p-3">
              Edita aquí o haz clic directamente sobre cualquier texto de la página para escribir al instante.
            </p>

            <div className="space-y-3.5">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                Marca y Contacto
              </h3>

              <div>
                <label htmlFor="insp-studio-name" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Nombre de la marca
                </label>
                <input
                  id="insp-studio-name"
                  type="text"
                  value={config.studioName}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, studioName: e.target.value }))
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                />
              </div>

              <div>
                <label htmlFor="insp-whatsapp" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Número de WhatsApp (con código de país)
                </label>
                <input
                  id="insp-whatsapp"
                  type="text"
                  value={config.whatsappNumber}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, whatsappNumber: e.target.value }))
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] tabular-nums focus:outline-none focus:border-[#C8A97E]"
                />
              </div>

              <div>
                <label htmlFor="insp-wa-msg" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Mensaje predeterminado de WhatsApp
                </label>
                <textarea
                  id="insp-wa-msg"
                  rows={2}
                  value={config.whatsappDefaultMessage}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      whatsappDefaultMessage: e.target.value,
                    }))
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                />
              </div>

              <div>
                <label htmlFor="insp-location" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Ubicación
                </label>
                <input
                  id="insp-location"
                  type="text"
                  value={config.location}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, location: e.target.value }))
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                />
              </div>

              <div>
                <label htmlFor="insp-email" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Correo electrónico
                </label>
                <input
                  id="insp-email"
                  type="email"
                  value={config.email}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                />
              </div>

              <div>
                <label htmlFor="insp-demo-url" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Enlace de muestra (Invitaciones)
                </label>
                <input
                  id="insp-demo-url"
                  type="url"
                  value={config.digitalInvitations.demoUrl}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      digitalInvitations: {
                        ...prev.digitalInvitations,
                        demoUrl: e.target.value,
                      },
                    }))
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="insp-ig" className="block text-[11px] text-[#A1A1AA] mb-1">
                    Instagram URL
                  </label>
                  <input
                    id="insp-ig"
                    type="url"
                    value={config.social.instagram}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        social: { ...prev.social, instagram: e.target.value },
                      }))
                    }
                    className="w-full bg-[#141414] border border-[#262626] px-2.5 py-2 text-[11px] text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>
                <div>
                  <label htmlFor="insp-fb" className="block text-[11px] text-[#A1A1AA] mb-1">
                    Facebook URL
                  </label>
                  <input
                    id="insp-fb"
                    type="url"
                    value={config.social.facebook}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        social: { ...prev.social, facebook: e.target.value },
                      }))
                    }
                    className="w-full bg-[#141414] border border-[#262626] px-2.5 py-2 text-[11px] text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#262626] space-y-3.5">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                Portada (Hero)
              </h3>
              <div>
                <label htmlFor="insp-hero-title" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Título principal
                </label>
                <textarea
                  id="insp-hero-title"
                  rows={3}
                  value={config.hero.title}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, title: e.target.value },
                    }))
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                />
              </div>
              <div>
                <label htmlFor="insp-hero-sub" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Subtítulo
                </label>
                <textarea
                  id="insp-hero-sub"
                  rows={2}
                  value={config.hero.subtitle}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, subtitle: e.target.value },
                    }))
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                />
              </div>
            </div>
          </>
        )}

        {/* TAB 2: PHOTOS & VIDEO MANAGER */}
        {activeTab === 'photos' && (
          <>
            <div className="space-y-2.5">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                Portada y Hero Video
              </h3>
              <div className="bg-[#141414] border border-[#262626] p-3 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-14 w-20 shrink-0 overflow-hidden border border-[#262626]">
                    <EditorialImage
                      src={config.hero.imageUrl}
                      alt="Portada actual"
                      objectPosition={config.hero.objectPosition}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#F5F5F0]">Fondo / Poster instantáneo</p>
                    <button
                      type="button"
                      onClick={onEditHeroPhoto}
                      className="mt-1.5 px-3 py-1 text-[11px] uppercase tracking-[0.1em] border border-[#C8A97E]/60 text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
                    >
                      Cambiar foto / fotograma
                    </button>
                  </div>
                </div>

                {/* Feature 1: Optional Hero Looping Video */}
                <div className="pt-2.5 border-t border-[#262626] space-y-2">
                  <label className="flex items-center justify-between gap-2 text-xs text-[#F5F5F0] cursor-pointer">
                    <span className="flex items-center gap-1.5">
                      <Film className="h-3.5 w-3.5 text-[#C8A97E] shrink-0" aria-hidden="true" />
                      <span>Video en bucle en portada</span>
                    </span>
                    <input
                      id="insp-hero-video-toggle"
                      data-testid="hero-video-toggle"
                      type="checkbox"
                      checked={Boolean(config.hero.videoEnabled)}
                      onChange={(e) =>
                        onUpdateConfig((prev) => ({
                          ...prev,
                          hero: { ...prev.hero, videoEnabled: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#C8A97E] shrink-0"
                    />
                  </label>

                  {config.hero.videoEnabled && (
                    <div className="space-y-1.5">
                      <label htmlFor="insp-hero-video-url" className="block text-[10px] text-[#A1A1AA]">
                        URL MP4/WebM directa o enlace de YouTube / Vimeo
                      </label>
                      <input
                        id="insp-hero-video-url"
                        data-testid="hero-video-url-input"
                        type="url"
                        value={config.hero.videoUrl ?? ''}
                        onChange={(e) =>
                          onUpdateConfig((prev) => ({
                            ...prev,
                            hero: { ...prev.hero, videoUrl: e.target.value },
                          }))
                        }
                        placeholder="https://...clip.mp4 o https://youtu.be/..."
                        className="w-full bg-[#0D0D0D] border border-[#262626] px-2.5 py-1.5 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                      />
                      {config.hero.videoUrl?.trim() ? (
                        parsedHeroVideo ? (
                          <p className="text-[10px] text-emerald-300">
                            {parsedHeroVideo.provider === 'direct'
                              ? 'Clip MP4/WebM activo en bucle silencioso · Poster listo.'
                              : parsedHeroVideo.provider === 'youtube'
                                ? 'YouTube en modo fondo silencioso · Poster de respaldo activo.'
                                : 'Vimeo en modo fondo silencioso · Poster de respaldo activo.'}
                          </p>
                        ) : (
                          <p className="text-[10px] text-amber-300">
                            Ingresa un enlace válido (.mp4, .webm, YouTube o Vimeo).
                          </p>
                        )
                      ) : (
                        <p className="text-[10px] text-[#A1A1AA]">
                          Usa tu foto actual como respaldo instantáneo y en móviles con ahorro de datos.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Phase 1: WebP Optimization, Watermark & Basic Image Protection */}
            <div className="pt-4 border-t border-[#262626] space-y-3.5">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                Optimización y Protección
              </h3>

              <div className="bg-[#141414] border border-[#262626] p-3 space-y-3">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <label htmlFor="insp-webp-quality" className="text-[#F5F5F0]">
                      Calidad WebP al subir
                    </label>
                    <span className="text-[#C8A97E] font-medium tabular-nums">
                      {mediaSettings.webpQuality}%
                    </span>
                  </div>
                  <input
                    id="insp-webp-quality"
                    type="range"
                    min={70}
                    max={90}
                    step={1}
                    value={mediaSettings.webpQuality}
                    onChange={(e) =>
                      onUpdateMediaSettings({ webpQuality: Number(e.target.value) })
                    }
                    className="w-full accent-[#C8A97E] cursor-pointer"
                  />
                  <p className="mt-1 text-[10px] text-[#A1A1AA]">
                    Auto-redimensionado: Portada 1920px · Galería 1200px · Miniaturas 600px
                  </p>
                </div>

                {/* Toggle A: Optional Discreet Watermark */}
                <div className="pt-2.5 border-t border-[#262626] space-y-2.5">
                  <label className="flex items-start justify-between gap-2 text-xs text-[#F5F5F0] cursor-pointer">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#C8A97E] shrink-0" aria-hidden="true" />
                      <span>Marca de agua en galería</span>
                    </span>
                    <input
                      id="insp-watermark-toggle"
                      type="checkbox"
                      checked={mediaSettings.watermarkEnabled}
                      onChange={(e) =>
                        onUpdateMediaSettings({ watermarkEnabled: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#C8A97E] mt-0.5 shrink-0"
                    />
                  </label>

                  {mediaSettings.watermarkEnabled && (
                    <div className="space-y-2.5 pl-1 pt-1">
                      <div>
                        <label
                          htmlFor="insp-watermark-text"
                          className="block text-[10px] uppercase tracking-[0.12em] text-[#A1A1AA] mb-1"
                        >
                          Texto / firma discreta
                        </label>
                        <input
                          id="insp-watermark-text"
                          type="text"
                          maxLength={32}
                          value={mediaSettings.watermarkText}
                          onChange={(e) =>
                            onUpdateMediaSettings({ watermarkText: e.target.value })
                          }
                          placeholder="IMAG"
                          className="w-full bg-[#0D0D0D] border border-[#262626] px-2.5 py-1.5 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <label htmlFor="insp-watermark-opacity" className="text-[#A1A1AA]">
                            Opacidad de marca de agua
                          </label>
                          <span className="text-[#C8A97E] tabular-nums">
                            {mediaSettings.watermarkOpacity}%
                          </span>
                        </div>
                        <input
                          id="insp-watermark-opacity"
                          type="range"
                          min={10}
                          max={60}
                          step={2}
                          value={mediaSettings.watermarkOpacity}
                          onChange={(e) =>
                            onUpdateMediaSettings({ watermarkOpacity: Number(e.target.value) })
                          }
                          className="w-full accent-[#C8A97E] cursor-pointer"
                        />
                      </div>

                      {onApplyWatermarkToGallery && (
                        <button
                          type="button"
                          disabled={isApplyingWatermark}
                          onClick={() => void onApplyWatermarkToGallery()}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-[11px] uppercase tracking-[0.08em] border border-[#C8A97E]/60 text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A] disabled:opacity-50 transition-colors"
                        >
                          {isApplyingWatermark && (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          )}
                          <span>
                            {isApplyingWatermark
                              ? 'Estampando galería...'
                              : 'Estampar en fotos actuales'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Toggle B: Basic Public Image Protection */}
                <div className="pt-2.5 border-t border-[#262626]">
                  <label className="flex items-start justify-between gap-2 text-xs text-[#F5F5F0] cursor-pointer">
                    <span className="flex items-start gap-1.5">
                      <Shield
                        className="h-3.5 w-3.5 text-[#C8A97E] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        Desactivar clic derecho en imágenes
                        <span className="block text-[10px] text-[#A1A1AA] mt-0.5">
                          Bloquea menú contextual y arrastre en la página pública.
                        </span>
                      </span>
                    </span>
                    <input
                      id="insp-protect-images-toggle"
                      type="checkbox"
                      checked={mediaSettings.protectImages}
                      onChange={(e) =>
                        onUpdateMediaSettings({ protectImages: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#C8A97E] mt-0.5 shrink-0"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Feature 6: Editable Event Categories */}
            <div className="pt-4 border-t border-[#262626] space-y-2.5">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                Categorías del Portafolio
              </h3>
              <div className="bg-[#141414] border border-[#262626] p-3 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const count = config.portfolio.filter((p) => p.category === cat).length;
                    return (
                      <span
                        key={cat}
                        className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] bg-[#0D0D0D] border border-[#262626] text-[#F5F5F0]"
                      >
                        <span>{cat}</span>
                        <span className="text-[10px] text-[#A1A1AA] tabular-nums">{count}</span>
                        {count === 0 && categories.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCategory(cat)}
                            aria-label={`Quitar categoría ${cat}`}
                            className="text-[#A1A1AA] hover:text-red-400"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
                <div className="flex gap-1.5">
                  <input
                    data-testid="new-category-input"
                    type="text"
                    maxLength={36}
                    value={newCategoryInput}
                    onChange={(e) => setNewCategoryInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    placeholder="Nueva categoría (ej. Destino)"
                    className="flex-1 min-w-0 bg-[#0D0D0D] border border-[#262626] px-2.5 py-1.5 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                  />
                  <button
                    type="button"
                    data-testid="add-category-btn"
                    onClick={handleAddCategory}
                    className="px-2.5 py-1.5 text-[11px] uppercase tracking-[0.08em] border border-[#C8A97E] text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors shrink-0"
                  >
                    Añadir
                  </button>
                </div>
              </div>
            </div>

            {/* Portfolio Photos & Facade Videos List */}
            <div className="pt-4 border-t border-[#262626] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                  Portafolio ({config.portfolio.length})
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="sidebar-add-video-btn"
                    onClick={onAddPortfolioVideo}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10px] uppercase tracking-[0.08em] border border-[#C8A97E]/70 text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
                  >
                    <Film className="h-3 w-3" aria-hidden="true" />
                    <span>Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={onAddPortfolioPhoto}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] uppercase tracking-[0.08em] bg-[#C8A97E] text-[#0A0A0A] font-medium hover:bg-[#d6ba93] transition-colors"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>Foto</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {config.portfolio.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="bg-[#141414] border border-[#262626] p-2.5 flex items-center gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onEditPortfolioPhoto(photo)}
                      aria-label={`Editar ${photo.title}`}
                      className="h-12 w-14 shrink-0 overflow-hidden border border-[#262626] hover:border-[#C8A97E]"
                    >
                      <EditorialImage
                        src={photo.imageUrl}
                        alt={photo.title}
                        edition={photo.edition}
                        objectPosition={photo.objectPosition}
                        className="h-full w-full object-cover"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#F5F5F0] truncate">{photo.title}</p>
                      <p className="text-[10px] text-[#A1A1AA] truncate">
                        {photo.mediaType === 'video' ? 'Video · ' : ''}
                        {photo.category} · {photo.edition === 'monochrome' ? 'B&N' : 'Color'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMovePortfolioPhoto(photo.id, -1)}
                        aria-label={`Subir ${photo.title}`}
                        className="h-7 w-7 inline-flex items-center justify-center border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={index === config.portfolio.length - 1}
                        onClick={() => onMovePortfolioPhoto(photo.id, 1)}
                        aria-label={`Bajar ${photo.title}`}
                        className="h-7 w-7 inline-flex items-center justify-center border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" aria-hidden="true" />
                      </button>
                      {config.portfolio.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeletePortfolioPhoto(photo.id)}
                          aria-label={`Eliminar ${photo.title}`}
                          className="h-7 w-7 inline-flex items-center justify-center border border-[#262626] text-[#A1A1AA] hover:text-red-400 hover:border-red-400/50"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Feature 3: Optional Vertical 9:16 Reels Carousel Module */}
            <div className="pt-4 border-t border-[#262626] space-y-3">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                  Reels Verticales 9:16
                </span>
                <input
                  id="insp-reels-toggle"
                  data-testid="reels-section-toggle"
                  type="checkbox"
                  checked={reelsSection.enabled}
                  onChange={(e) =>
                    handleUpdateReels((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#C8A97E]"
                />
              </label>

              {reelsSection.enabled && (
                <div className="bg-[#141414] border border-[#262626] p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#A1A1AA]">
                      {reelsSection.items.length} clip(s) 9:16
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateReels((prev) => ({
                          ...prev,
                          items: [
                            ...prev.items,
                            {
                              id: `reel-${Date.now()}`,
                              title: 'Nuevo Reel Editorial',
                              category: categories[0] || 'Bodas',
                              videoUrl: '',
                              posterUrl: config.hero.imageUrl,
                              durationLabel: '0:20',
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] uppercase tracking-[0.08em] border border-[#C8A97E] text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A]"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>Agregar reel</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {reelsSection.items.map((reel) => (
                      <div
                        key={reel.id}
                        className="bg-[#0D0D0D] border border-[#262626] p-2.5 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onEditReelPoster(reel)}
                            aria-label={`Cambiar portada de ${reel.title}`}
                            className="h-12 w-8 shrink-0 overflow-hidden border border-[#262626] hover:border-[#C8A97E]"
                          >
                            <EditorialImage
                              src={reel.posterUrl}
                              alt={reel.title}
                              className="h-full w-full object-cover"
                            />
                          </button>
                          <div className="min-w-0 flex-1 space-y-1">
                            <input
                              type="text"
                              value={reel.title}
                              onChange={(e) =>
                                handleUpdateReels((prev) => ({
                                  ...prev,
                                  items: prev.items.map((item) =>
                                    item.id === reel.id
                                      ? { ...item, title: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              placeholder="Título del reel"
                              className="w-full bg-[#141414] border border-[#262626] px-2 py-1 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                            />
                            <div className="flex gap-1.5">
                              <select
                                value={reel.category}
                                onChange={(e) =>
                                  handleUpdateReels((prev) => ({
                                    ...prev,
                                    items: prev.items.map((item) =>
                                      item.id === reel.id
                                        ? { ...item, category: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                className="flex-1 min-w-0 bg-[#141414] border border-[#262626] px-1.5 py-1 text-[10px] text-[#F5F5F0]"
                              >
                                {categories.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={reel.durationLabel ?? ''}
                                onChange={(e) =>
                                  handleUpdateReels((prev) => ({
                                    ...prev,
                                    items: prev.items.map((item) =>
                                      item.id === reel.id
                                        ? { ...item, durationLabel: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                placeholder="0:20"
                                className="w-14 bg-[#141414] border border-[#262626] px-1.5 py-1 text-[10px] text-[#F5F5F0] tabular-nums"
                              />
                            </div>
                          </div>
                          {reelsSection.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateReels((prev) => ({
                                  ...prev,
                                  items: prev.items.filter((item) => item.id !== reel.id),
                                }))
                              }
                              aria-label={`Eliminar reel ${reel.title}`}
                              className="h-7 w-7 inline-flex items-center justify-center border border-[#262626] text-[#A1A1AA] hover:text-red-400 shrink-0"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <input
                          type="url"
                          value={reel.videoUrl}
                          onChange={(e) =>
                            handleUpdateReels((prev) => ({
                              ...prev,
                              items: prev.items.map((item) =>
                                item.id === reel.id
                                  ? { ...item, videoUrl: e.target.value }
                                  : item
                              ),
                            }))
                          }
                          placeholder="URL MP4/WebM o YouTube Shorts / Vimeo"
                          className="w-full bg-[#141414] border border-[#262626] px-2 py-1 text-[11px] text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Feature 4: Optional Before & After Comparison Module */}
            <div className="pt-4 border-t border-[#262626] space-y-3">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Comparador Antes / Después</span>
                </span>
                <input
                  id="insp-before-after-toggle"
                  data-testid="before-after-toggle"
                  type="checkbox"
                  checked={beforeAfterSection.enabled}
                  onChange={(e) => handleUpdateBeforeAfter({ enabled: e.target.checked })}
                  className="h-4 w-4 accent-[#C8A97E]"
                />
              </label>

              {beforeAfterSection.enabled && (
                <div className="bg-[#141414] border border-[#262626] p-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onEditBeforeAfterPhoto('before')}
                      className="py-1.5 px-2 text-[11px] border border-[#C8A97E]/60 text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
                    >
                      Foto Antes
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditBeforeAfterPhoto('after')}
                      className="py-1.5 px-2 text-[11px] border border-[#C8A97E]/60 text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
                    >
                      Foto Después
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={beforeAfterSection.beforeLabel}
                      onChange={(e) => handleUpdateBeforeAfter({ beforeLabel: e.target.value })}
                      placeholder="Antes"
                      className="w-full bg-[#0D0D0D] border border-[#262626] px-2 py-1.5 text-[11px] text-[#F5F5F0]"
                    />
                    <input
                      type="text"
                      value={beforeAfterSection.afterLabel}
                      onChange={(e) => handleUpdateBeforeAfter({ afterLabel: e.target.value })}
                      placeholder="Después"
                      className="w-full bg-[#0D0D0D] border border-[#262626] px-2 py-1.5 text-[11px] text-[#F5F5F0]"
                    />
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* TAB 3: STYLE & LAYOUT */}
        {activeTab === 'style' && (
          <>
            {/* Quick Template Launcher */}
            <div className="bg-[#141414] border border-[#C8A97E]/40 p-4">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#C8A97E]">
                Plantilla activa
              </p>
              <p className="mt-1 font-serif text-lg text-[#F5F5F0]">{doc.templateName}</p>
              <button
                type="button"
                onClick={onOpenTemplates}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs uppercase tracking-[0.12em] font-medium bg-[#C8A97E] text-[#0A0A0A] hover:bg-[#d6ba93] transition-colors"
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cambiar entre 100 plantillas</span>
              </button>
            </div>

            {/* Palettes */}
            <div className="space-y-2.5">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                Paleta Editorial
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {EDITORIAL_PALETTES.map((palette) => {
                  const active = theme.id === palette.id;
                  return (
                    <button
                      key={palette.id}
                      type="button"
                      onClick={() => onUpdateTheme(palette)}
                      className={`p-2.5 text-left border transition-colors ${
                        active
                          ? 'border-[#C8A97E] bg-[#1A1814]'
                          : 'border-[#262626] bg-[#141414] hover:border-[#C8A97E]/50'
                      }`}
                    >
                      <div className="flex items-center gap-1 mb-1.5" aria-hidden="true">
                        {[palette.bg, palette.surface, palette.accent, palette.text].map(
                          (color, i) => (
                            <span
                              key={i}
                              style={{ backgroundColor: color }}
                              className="h-3.5 w-3.5 border border-white/20"
                            />
                          )
                        )}
                      </div>
                      <p className="text-[11px] text-[#F5F5F0] truncate">{palette.name}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Typography */}
            <div className="pt-4 border-t border-[#262626] space-y-3">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                Tipografía
              </h3>
              <div>
                <label htmlFor="insp-font-display" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Fuente de títulos (Serif)
                </label>
                <select
                  id="insp-font-display"
                  value={theme.displayFont}
                  onChange={(e) =>
                    onUpdateTheme({ displayFont: e.target.value as DisplayFontId })
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                >
                  {DISPLAY_FONTS.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="insp-font-body" className="block text-[11px] text-[#A1A1AA] mb-1">
                  Fuente de textos (Sans)
                </label>
                <select
                  id="insp-font-body"
                  value={theme.bodyFont}
                  onChange={(e) =>
                    onUpdateTheme({ bodyFont: e.target.value as BodyFontId })
                  }
                  className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                >
                  {BODY_FONTS.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Structure Controls */}
            <div className="pt-4 border-t border-[#262626] space-y-3.5">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                Composición
              </h3>

              <div>
                <span className="block text-[11px] text-[#A1A1AA] mb-1.5">Portada</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'left', label: 'Izquierda' },
                      { id: 'center', label: 'Centrado' },
                      { id: 'split', label: 'Dividido' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateTheme({ heroLayout: item.id as HeroLayoutStyle })}
                      className={`py-1.5 text-[11px] border transition-colors ${
                        theme.heroLayout === item.id
                          ? 'bg-[#C8A97E] text-[#0A0A0A] border-[#C8A97E] font-medium'
                          : 'bg-[#141414] text-[#A1A1AA] border-[#262626] hover:text-[#F5F5F0]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] text-[#A1A1AA] mb-1.5">
                  Cuadrícula de Portafolio
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'asymmetric', label: 'Editorial' },
                      { id: 'columns3', label: '3 Cols' },
                      { id: 'editorial2', label: '2 Amplias' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateTheme({ gridStyle: item.id as PortfolioGridStyle })}
                      className={`py-1.5 text-[11px] border transition-colors ${
                        theme.gridStyle === item.id
                          ? 'bg-[#C8A97E] text-[#0A0A0A] border-[#C8A97E] font-medium'
                          : 'bg-[#141414] text-[#A1A1AA] border-[#262626] hover:text-[#F5F5F0]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] text-[#A1A1AA] mb-1.5">Esquinas</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'sharp', label: 'Afilado Editorial' },
                      { id: 'soft', label: 'Suave' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateTheme({ radius: item.id as CornerRadiusStyle })}
                      className={`py-1.5 text-[11px] border transition-colors ${
                        theme.radius === item.id
                          ? 'bg-[#C8A97E] text-[#0A0A0A] border-[#C8A97E] font-medium'
                          : 'bg-[#141414] text-[#A1A1AA] border-[#262626] hover:text-[#F5F5F0]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Section Visibility */}
            <div className="pt-4 border-t border-[#262626] space-y-2.5">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#C8A97E]">
                Secciones visibles
              </h3>
              {(
                [
                  { key: 'portfolio', label: 'Portafolio interactivo' },
                  { key: 'services', label: 'Tarjetas de servicios' },
                  { key: 'invitations', label: 'Invitaciones digitales' },
                  { key: 'floatingWhatsApp', label: 'Botón flotante WhatsApp' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between py-1.5 text-xs text-[#F5F5F0] cursor-pointer"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={sections[item.key]}
                    onChange={(e) => onUpdateSections({ [item.key]: e.target.checked })}
                    className="h-4 w-4 accent-[#C8A97E]"
                  />
                </label>
              ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
