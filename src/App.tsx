import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  DEFAULT_SITE_CONFIG,
  EDITORIAL_IMAGES,
  IMAG_TEMPLATES,
} from './data/templates';
import type {
  ActiveTemplateState,
  ImagTemplate,
  PortfolioPhoto,
  SectionVisibility,
  SiteConfig,
  SiteMediaSettings,
  SiteTheme,
} from './types/site';
import {
  analyzePageWeight,
  isExternalHttpsImageUrl,
  optimizeUrlToWebP,
  resolveMediaSettings,
} from './utils/imageOptimization';
import {
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryStack,
} from './utils/editor';
import {
  applyTemplateDesignOnly,
  composeEditorDocument,
  resolveThemeVisuals,
  splitEditorDocument,
} from './utils/templateSeparation';
import {
  clearCustomDefaultTemplate,
  loadActiveTemplateAsync,
  loadCustomDefaultTemplateAsync,
  loadLocalActiveTemplateSync,
  loadLocalCustomDefaultSync,
  loadLocalSiteContentSync,
  loadSiteContentAsync,
  saveActiveTemplateState,
  saveCustomDefaultTemplate,
  saveSiteContent,
  type StoredDefaultRecord,
} from './utils/defaultTemplateStorage';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { PortfolioSection } from './components/PortfolioSection';
import { ReelsCarouselSection } from './components/ReelsCarouselSection';
import { BeforeAfterSection } from './components/BeforeAfterSection';
import { ServicesSection } from './components/ServicesSection';
import { DigitalInvitationsSection } from './components/DigitalInvitationsSection';
import { ContactFooter } from './components/ContactFooter';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { StudioToolbar } from './components/editor/StudioToolbar';
import { InspectorSidebar } from './components/editor/InspectorSidebar';
import { TemplatesModal } from './components/editor/TemplatesModal';
import { PhotoPickerModal, type PhotoEditTarget } from './components/editor/PhotoPickerModal';
import { ExportModal } from './components/editor/ExportModal';
import {
  resolveBeforeAfterSection,
  resolvePortfolioCategories,
  resolveReelsSection,
} from './utils/videoMedia';

/**
 * CONFIGURACIÓN PREDETERMINADA DEL SITIO (IMAG — imag.com.mx)
 * Esta página se conserva como plantilla predeterminada (#001 IMAG Editorial Clásico)
 * y se puede editar visualmente o combinar con el diseño de cualquiera de las 100 plantillas IMAG.
 */
export const SITE_CONFIG: SiteConfig = DEFAULT_SITE_CONFIG;

interface SeparatedEditorState {
  siteContent: SiteConfig;
  templateState: ActiveTemplateState;
}

function createFactoryTemplateState(): ActiveTemplateState {
  const defaultTemplate = IMAG_TEMPLATES[0];
  return {
    activeTemplateId: defaultTemplate.id,
    templateName: defaultTemplate.name,
    theme: { ...defaultTemplate.theme },
    sections: { ...defaultTemplate.sections },
  };
}

function loadInitialSeparatedStateSync(): SeparatedEditorState {
  const customDefault = loadLocalCustomDefaultSync();
  const savedContent = loadLocalSiteContentSync();
  const savedTemplate = loadLocalActiveTemplateSync();

  const siteContent = savedContent
    ? savedContent
    : customDefault
      ? structuredClone(customDefault.document.config)
      : structuredClone(IMAG_TEMPLATES[0].config);

  const templateState = savedTemplate
    ? savedTemplate
    : customDefault
      ? splitEditorDocument(customDefault.document).templateState
      : createFactoryTemplateState();

  return { siteContent, templateState };
}

export default function App() {
  const [history, setHistory] = useState<HistoryStack<SeparatedEditorState>>(() =>
    createHistory(loadInitialSeparatedStateSync())
  );
  const [customDefault, setCustomDefault] = useState<StoredDefaultRecord | null>(() =>
    loadLocalCustomDefaultSync()
  );
  const [defaultJustSaved, setDefaultJustSaved] = useState(false);
  const [isEditing, setIsEditing] = useState(true);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [photoTarget, setPhotoTarget] = useState<PhotoEditTarget | null>(null);
  const [isApplyingWatermark, setIsApplyingWatermark] = useState(false);
  const hydratedRef = useRef(false);
  const userEditedBeforeHydrationRef = useRef(false);
  const defaultSavedTimerRef = useRef<number | null>(null);

  const { siteContent, templateState } = history.present;
  const doc = useMemo(
    () => composeEditorDocument(siteContent, templateState),
    [siteContent, templateState]
  );
  const { config, theme, sections } = doc;
  const mediaSettings = useMemo(() => resolveMediaSettings(config), [config]);
  const portfolioCategories = useMemo(() => resolvePortfolioCategories(config), [config]);
  const reelsSection = useMemo(() => resolveReelsSection(config), [config]);
  const beforeAfterSection = useMemo(() => resolveBeforeAfterSection(config), [config]);
  const pageWeight = useMemo(() => analyzePageWeight(config), [config]);

  // Hydrate separated siteContent, activeTemplateState, and custom default independently
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const [savedDefault, savedContent, savedTemplate] = await Promise.all([
        loadCustomDefaultTemplateAsync(),
        loadSiteContentAsync(),
        loadActiveTemplateAsync(),
      ]);
      if (cancelled) return;

      if (savedDefault) {
        setCustomDefault(savedDefault);
      }

      if (!userEditedBeforeHydrationRef.current) {
        const nextContent =
          savedContent ??
          (savedDefault ? structuredClone(savedDefault.document.config) : null);
        const nextTemplate =
          savedTemplate ??
          (savedDefault ? splitEditorDocument(savedDefault.document).templateState : null);

        if (nextContent || nextTemplate) {
          setHistory((prev) =>
            createHistory({
              siteContent: nextContent ?? prev.present.siteContent,
              templateState: nextTemplate ?? prev.present.templateState,
            })
          );
        }
      }
      hydratedRef.current = true;
    }

    void hydrate();
    return () => {
      cancelled = true;
      if (defaultSavedTimerRef.current !== null) {
        window.clearTimeout(defaultSavedTimerRef.current);
      }
    };
  }, []);

  // Persist siteContent separately (photos, texts, services, portfolio, contact & links)
  useEffect(() => {
    if (!hydratedRef.current) return;
    void saveSiteContent(siteContent);
  }, [siteContent]);

  // Persist activeTemplateId & visual design styles separately
  useEffect(() => {
    if (!hydratedRef.current) return;
    void saveActiveTemplateState(templateState);
  }, [templateState]);

  const commitState = useCallback(
    (updater: (prev: SeparatedEditorState) => SeparatedEditorState) => {
      userEditedBeforeHydrationRef.current = true;
      setHistory((prev) => pushHistory(prev, updater(prev.present)));
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoHistory(prev));
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoHistory(prev));
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+Z & Ctrl/Cmd+Y
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      } else if (
        event.key.toLowerCase() === 'y' ||
        (event.key.toLowerCase() === 'z' && event.shiftKey)
      ) {
        event.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleUpdateConfig = useCallback(
    (updater: (prev: SiteConfig) => SiteConfig) => {
      commitState((prev) => ({
        ...prev,
        siteContent: updater(prev.siteContent),
      }));
    },
    [commitState]
  );

  const handleUpdateMediaSettings = useCallback(
    (patch: Partial<SiteMediaSettings>) => {
      handleUpdateConfig((prev) => ({
        ...prev,
        mediaSettings: {
          ...resolveMediaSettings(prev),
          ...patch,
        },
      }));
    },
    [handleUpdateConfig]
  );

  const handleApplyWatermarkToGallery = useCallback(async () => {
    if (isApplyingWatermark) return;
    const settings = resolveMediaSettings(config);
    if (!settings.watermarkEnabled) return;
    setIsApplyingWatermark(true);
    try {
      const updatedPortfolio = await Promise.all(
        config.portfolio.map(async (photo) => {
          if (!photo.imageUrl || isExternalHttpsImageUrl(photo.imageUrl)) {
            return photo;
          }
          const processed = await optimizeUrlToWebP(photo.imageUrl, {
            section: 'gallery',
            qualityPercent: settings.webpQuality,
            watermark: {
              enabled: true,
              text: settings.watermarkText,
              opacityPercent: settings.watermarkOpacity,
            },
          });
          if (!processed) return photo;
          return { ...photo, imageUrl: processed.dataUrl };
        })
      );
      handleUpdateConfig((prev) => ({
        ...prev,
        portfolio: updatedPortfolio,
      }));
    } finally {
      setIsApplyingWatermark(false);
    }
  }, [config, handleUpdateConfig, isApplyingWatermark]);

  const handleUpdateTheme = useCallback(
    (patch: Partial<SiteTheme>) => {
      commitState((prev) => ({
        ...prev,
        templateState: {
          ...prev.templateState,
          theme: { ...prev.templateState.theme, ...patch },
        },
      }));
    },
    [commitState]
  );

  const handleUpdateSections = useCallback(
    (patch: Partial<SectionVisibility>) => {
      commitState((prev) => ({
        ...prev,
        templateState: {
          ...prev.templateState,
          sections: { ...prev.templateState.sections, ...patch },
        },
      }));
    },
    [commitState]
  );

  // Switch template design ONLY — never overwrites siteContent (photos, texts, links, contact)
  const handleSelectTemplate = useCallback(
    (template: ImagTemplate) => {
      commitState((prev) =>
        applyTemplateDesignOnly(prev.siteContent, prev.templateState, template)
      );
    },
    [commitState]
  );

  const handleSaveAsDefault = useCallback(() => {
    void (async () => {
      const { record } = await saveCustomDefaultTemplate(doc);
      setCustomDefault(record);
      setDefaultJustSaved(true);
      if (defaultSavedTimerRef.current !== null) {
        window.clearTimeout(defaultSavedTimerRef.current);
      }
      defaultSavedTimerRef.current = window.setTimeout(() => {
        setDefaultJustSaved(false);
      }, 2600);
    })();
  }, [doc]);

  // Return to "Predeterminada" design ONLY — preserves 100% of current siteContent
  const handleResetDefault = useCallback(() => {
    const targetDesign = customDefault
      ? {
          id: customDefault.document.templateId,
          name: customDefault.document.templateName,
          theme: { ...customDefault.document.theme },
        }
      : IMAG_TEMPLATES[0];

    commitState((prev) =>
      applyTemplateDesignOnly(prev.siteContent, prev.templateState, targetDesign)
    );
  }, [commitState, customDefault]);

  // Restore factory #001 design ONLY — preserves 100% of current siteContent
  const handleClearCustomDefault = useCallback(() => {
    void clearCustomDefaultTemplate();
    setCustomDefault(null);
    commitState((prev) =>
      applyTemplateDesignOnly(prev.siteContent, prev.templateState, IMAG_TEMPLATES[0])
    );
  }, [commitState]);

  const handleApplyPhotoEdit = useCallback(
    (updated: PhotoEditTarget) => {
      if (updated.kind === 'hero') {
        handleUpdateConfig((prev) => ({
          ...prev,
          hero: {
            ...prev.hero,
            imageUrl: updated.imageUrl,
            objectPosition: updated.objectPosition ?? prev.hero.objectPosition,
          },
        }));
      } else if (updated.kind === 'reel' && updated.reelId) {
        handleUpdateConfig((prev) => {
          const currentReels = resolveReelsSection(prev);
          return {
            ...prev,
            reelsSection: {
              ...currentReels,
              items: currentReels.items.map((item) =>
                item.id === updated.reelId ? { ...item, posterUrl: updated.imageUrl } : item
              ),
            },
          };
        });
      } else if (updated.kind === 'beforeAfter' && updated.beforeAfterSlot) {
        handleUpdateConfig((prev) => {
          const currentBA = resolveBeforeAfterSection(prev);
          return {
            ...prev,
            beforeAfterSection: {
              ...currentBA,
              ...(updated.beforeAfterSlot === 'before'
                ? { beforeImageUrl: updated.imageUrl }
                : { afterImageUrl: updated.imageUrl }),
            },
          };
        });
      } else if (updated.photoId) {
        handleUpdateConfig((prev) => ({
          ...prev,
          portfolio: prev.portfolio.map((photo) =>
            photo.id === updated.photoId
              ? {
                  ...photo,
                  imageUrl: updated.imageUrl,
                  title: updated.title || photo.title,
                  location: updated.location ?? photo.location,
                  category: updated.category ?? photo.category,
                  edition: updated.edition ?? photo.edition,
                  objectPosition: updated.objectPosition ?? photo.objectPosition,
                  mediaType: updated.mediaType ?? photo.mediaType,
                  videoUrl: updated.videoUrl ?? photo.videoUrl,
                }
              : photo
          ),
        }));
      }
    },
    [handleUpdateConfig]
  );

  const handleAddPortfolioPhoto = useCallback(() => {
    const newId = `custom-${Date.now()}`;
    const newPhoto: PortfolioPhoto = {
      id: newId,
      title: 'Nueva Sesión IMAG',
      category: 'Editorial',
      location: 'Jalisco, México',
      year: '2026',
      imageUrl: EDITORIAL_IMAGES.editorialEstudio,
      layout: 'standard',
      edition: 'color',
      objectPosition: 'center 20%',
      mediaType: 'photo',
    };
    handleUpdateConfig((prev) => ({
      ...prev,
      portfolio: [newPhoto, ...prev.portfolio],
    }));
    setPhotoTarget({
      kind: 'portfolio',
      photoId: newPhoto.id,
      imageUrl: newPhoto.imageUrl,
      title: newPhoto.title,
      location: newPhoto.location,
      year: newPhoto.year,
      category: newPhoto.category,
      edition: newPhoto.edition,
      objectPosition: newPhoto.objectPosition,
      mediaType: 'photo',
      videoUrl: '',
    });
  }, [handleUpdateConfig]);

  const handleAddPortfolioVideo = useCallback(() => {
    const newId = `video-${Date.now()}`;
    const newVideoItem: PortfolioPhoto = {
      id: newId,
      title: 'Highlight Film Editorial',
      category: 'Video / Drone',
      location: 'Jalisco, México',
      year: '2026',
      imageUrl: EDITORIAL_IMAGES.bodaVelas,
      layout: 'standard',
      edition: 'color',
      objectPosition: '50% 50%',
      mediaType: 'video',
      videoUrl: '',
    };
    handleUpdateConfig((prev) => ({
      ...prev,
      portfolio: [newVideoItem, ...prev.portfolio],
    }));
    setPhotoTarget({
      kind: 'portfolio',
      photoId: newVideoItem.id,
      imageUrl: newVideoItem.imageUrl,
      title: newVideoItem.title,
      location: newVideoItem.location,
      year: newVideoItem.year,
      category: newVideoItem.category,
      edition: newVideoItem.edition,
      objectPosition: newVideoItem.objectPosition,
      mediaType: 'video',
      videoUrl: '',
    });
  }, [handleUpdateConfig]);

  const handleDeletePortfolioPhoto = useCallback(
    (id: string) => {
      handleUpdateConfig((prev) => ({
        ...prev,
        portfolio: prev.portfolio.filter((item) => item.id !== id),
      }));
    },
    [handleUpdateConfig]
  );

  const handleMovePortfolioPhoto = useCallback(
    (id: string, direction: -1 | 1) => {
      handleUpdateConfig((prev) => {
        const idx = prev.portfolio.findIndex((item) => item.id === id);
        const nextIdx = idx + direction;
        if (idx < 0 || nextIdx < 0 || nextIdx >= prev.portfolio.length) return prev;
        const copy = [...prev.portfolio];
        const [moved] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, moved);
        return { ...prev, portfolio: copy };
      });
    },
    [handleUpdateConfig]
  );

  const themeVisuals = resolveThemeVisuals(theme);
  const themeStyle = {
    '--imag-bg': theme.bg,
    '--imag-surface': theme.surface,
    '--imag-text': theme.text,
    '--imag-muted': theme.muted,
    '--imag-accent': theme.accent,
    '--imag-accent-ink': theme.accentInk,
    '--imag-border': theme.border,
    '--imag-font-display': `"${theme.displayFont}", Georgia, serif`,
    '--imag-font-body': `"${theme.bodyFont}", system-ui, sans-serif`,
    '--imag-radius': theme.radius === 'soft' ? '8px' : '0px',
    '--imag-heading-weight': themeVisuals.headingWeight,
    '--imag-heading-style': themeVisuals.headingStyle,
    '--imag-heading-transform': themeVisuals.headingTransform,
    '--imag-heading-tracking': themeVisuals.headingTracking,
    '--imag-hero-title-size': themeVisuals.heroTitleClamp,
    '--imag-section-title-size': themeVisuals.sectionTitleSize,
    '--imag-card-shadow': themeVisuals.cardShadow,
  } as CSSProperties;

  const isMobileCanvas = isEditing && viewport === 'mobile';

  return (
    <div className="min-h-screen bg-[#070707] text-[#F5F5F0]">
      <StudioToolbar
        templateName={doc.templateName}
        isEditing={isEditing}
        viewport={viewport}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        hasCustomDefault={Boolean(customDefault)}
        defaultJustSaved={defaultJustSaved}
        mobileInspectorOpen={mobileInspectorOpen}
        pageWeight={pageWeight}
        onToggleMode={(editing) => {
          setIsEditing(editing);
          if (!editing) {
            setViewport('desktop');
            setMobileInspectorOpen(false);
          }
        }}
        onSetViewport={setViewport}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSaveAsDefault={handleSaveAsDefault}
        onResetDefault={handleResetDefault}
        onToggleMobileInspector={() => setMobileInspectorOpen((prev) => !prev)}
      />

      <div className={isEditing ? 'flex flex-col lg:flex-row min-h-[calc(100vh-56px)]' : ''}>
        {/* Live Website Canvas */}
        <div
          className={`flex-1 min-w-0 ${
            isMobileCanvas ? 'py-8 px-4 flex justify-center bg-[#060606]' : ''
          }`}
        >
          <div
            data-testid="site-canvas"
            data-template-id={doc.templateId}
            style={themeStyle}
            className={`imag-site-canvas min-h-screen transition-[max-width] duration-300 ${
              isMobileCanvas
                ? 'w-full max-w-[390px] border border-[#262626] shadow-2xl shadow-black/70 overflow-x-hidden'
                : 'w-full'
            }`}
          >
            <Navbar
              studioName={config.studioName}
              whatsappNumber={config.whatsappNumber}
              whatsappMessage={config.whatsappDefaultMessage}
              sections={sections}
              isEditorMode={isEditing}
              isLightTheme={theme.mode === 'light'}
              isSplitHero={theme.heroLayout === 'split'}
            />

            <main>
              <HeroSection
                kicker={config.hero.kicker}
                title={config.hero.title}
                subtitle={config.hero.subtitle}
                location={config.location}
                imageUrl={config.hero.imageUrl}
                imageAlt={config.hero.imageAlt}
                objectPosition={config.hero.objectPosition}
                videoEnabled={config.hero.videoEnabled}
                videoUrl={config.hero.videoUrl}
                protectImages={!isEditing && mediaSettings.protectImages}
                primaryCtaLabel={config.hero.primaryCtaLabel}
                secondaryCtaLabel={config.hero.secondaryCtaLabel}
                whatsappNumber={config.whatsappNumber}
                whatsappMessage={config.whatsappDefaultMessage}
                layoutStyle={theme.heroLayout}
                overlayStyle={themeVisuals.overlayStyle}
                isEditing={isEditing}
                onUpdateHero={(patch) =>
                  handleUpdateConfig((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, ...patch },
                  }))
                }
                onUpdateLocation={(location) =>
                  handleUpdateConfig((prev) => ({ ...prev, location }))
                }
                onEditHeroPhoto={() =>
                  setPhotoTarget({
                    kind: 'hero',
                    imageUrl: config.hero.imageUrl,
                    title: 'Fotografía de Portada',
                    edition: 'color',
                    objectPosition: config.hero.objectPosition || '66% 50%',
                  })
                }
              />

              {sections.portfolio && (
                <PortfolioSection
                  kicker={config.portfolioSection.kicker}
                  heading={config.portfolioSection.heading}
                  description={config.portfolioSection.description}
                  photos={config.portfolio}
                  categories={portfolioCategories}
                  whatsappNumber={config.whatsappNumber}
                  gridStyle={theme.gridStyle}
                  sectionAlign={themeVisuals.sectionAlign}
                  cardStyle={themeVisuals.cardStyle}
                  protectImages={!isEditing && mediaSettings.protectImages}
                  isEditing={isEditing}
                  onUpdateSectionCopy={(patch) =>
                    handleUpdateConfig((prev) => ({
                      ...prev,
                      portfolioSection: { ...prev.portfolioSection, ...patch },
                    }))
                  }
                  onEditPhoto={(photo) =>
                    setPhotoTarget({
                      kind: 'portfolio',
                      photoId: photo.id,
                      imageUrl: photo.imageUrl,
                      title: photo.title,
                      location: photo.location,
                      year: photo.year,
                      category: photo.category,
                      edition: photo.edition,
                      objectPosition: photo.objectPosition,
                      mediaType: photo.mediaType ?? 'photo',
                      videoUrl: photo.videoUrl ?? '',
                    })
                  }
                  onAddPhoto={handleAddPortfolioPhoto}
                  onAddVideo={handleAddPortfolioVideo}
                />
              )}

              {/* Optional Phase 2 Module: Vertical 9:16 Reels Carousel */}
              <ReelsCarouselSection
                section={reelsSection}
                sectionAlign={themeVisuals.sectionAlign}
                cardStyle={themeVisuals.cardStyle}
                protectImages={!isEditing && mediaSettings.protectImages}
                isEditing={isEditing}
                onUpdateCopy={(patch) =>
                  handleUpdateConfig((prev) => ({
                    ...prev,
                    reelsSection: { ...resolveReelsSection(prev), ...patch },
                  }))
                }
                onEditReelPoster={(reel) =>
                  setPhotoTarget({
                    kind: 'reel',
                    reelId: reel.id,
                    imageUrl: reel.posterUrl,
                    title: reel.title,
                    edition: 'color',
                    objectPosition: '50% 50%',
                  })
                }
                onAddReel={() =>
                  handleUpdateConfig((prev) => {
                    const current = resolveReelsSection(prev);
                    return {
                      ...prev,
                      reelsSection: {
                        ...current,
                        items: [
                          ...current.items,
                          {
                            id: `reel-${Date.now()}`,
                            title: 'Nuevo Reel Editorial',
                            category: portfolioCategories[0] || 'Bodas',
                            videoUrl: '',
                            posterUrl: prev.hero.imageUrl,
                            durationLabel: '0:20',
                          },
                        ],
                      },
                    };
                  })
                }
              />

              {/* Optional Phase 2 Module: Interactive Before & After Comparison */}
              <BeforeAfterSection
                section={beforeAfterSection}
                sectionAlign={themeVisuals.sectionAlign}
                protectImages={!isEditing && mediaSettings.protectImages}
                isEditing={isEditing}
                onUpdateSection={(patch) =>
                  handleUpdateConfig((prev) => ({
                    ...prev,
                    beforeAfterSection: { ...resolveBeforeAfterSection(prev), ...patch },
                  }))
                }
                onEditPhoto={(slot) =>
                  setPhotoTarget({
                    kind: 'beforeAfter',
                    beforeAfterSlot: slot,
                    imageUrl:
                      slot === 'before'
                        ? beforeAfterSection.beforeImageUrl
                        : beforeAfterSection.afterImageUrl,
                    title: slot === 'before' ? 'Foto Antes' : 'Foto Después',
                    edition: 'color',
                    objectPosition: '50% 50%',
                  })
                }
              />

              {sections.services && (
                <ServicesSection
                  kicker={config.servicesSection.kicker}
                  heading={config.servicesSection.heading}
                  description={config.servicesSection.description}
                  services={config.services}
                  whatsappNumber={config.whatsappNumber}
                  servicesLayout={themeVisuals.servicesLayout}
                  sectionAlign={themeVisuals.sectionAlign}
                  cardStyle={themeVisuals.cardStyle}
                  isEditing={isEditing}
                  onUpdateSectionCopy={(patch) =>
                    handleUpdateConfig((prev) => ({
                      ...prev,
                      servicesSection: { ...prev.servicesSection, ...patch },
                    }))
                  }
                  onUpdateService={(id, patch) =>
                    handleUpdateConfig((prev) => ({
                      ...prev,
                      services: prev.services.map((service) =>
                        service.id === id ? { ...service, ...patch } : service
                      ),
                    }))
                  }
                />
              )}

              {sections.invitations && (
                <DigitalInvitationsSection
                  kicker={config.digitalInvitations.kicker}
                  heading={config.digitalInvitations.heading}
                  description={config.digitalInvitations.description}
                  demoUrl={config.digitalInvitations.demoUrl}
                  whatsappNumber={config.whatsappNumber}
                  whatsappMessage={config.digitalInvitations.whatsappMessage}
                  specimen={config.digitalInvitations.specimen}
                  isEditing={isEditing}
                  onUpdateInvitations={(patch) =>
                    handleUpdateConfig((prev) => ({
                      ...prev,
                      digitalInvitations: {
                        ...prev.digitalInvitations,
                        ...(patch.kicker !== undefined ? { kicker: patch.kicker } : {}),
                        ...(patch.heading !== undefined ? { heading: patch.heading } : {}),
                        ...(patch.description !== undefined
                          ? { description: patch.description }
                          : {}),
                        specimen: patch.specimen
                          ? { ...prev.digitalInvitations.specimen, ...patch.specimen }
                          : prev.digitalInvitations.specimen,
                      },
                    }))
                  }
                />
              )}
            </main>

            <ContactFooter
              studioName={config.studioName}
              location={config.location}
              email={config.email}
              whatsappNumber={config.whatsappNumber}
              whatsappMessage={config.whatsappDefaultMessage}
              instagramUrl={config.social.instagram}
              facebookUrl={config.social.facebook}
              kicker={config.contactSection.kicker}
              heading={config.contactSection.heading}
              description={config.contactSection.description}
              ctaLabel={config.contactSection.ctaLabel}
              isEditing={isEditing}
              onUpdateContact={(patch) =>
                handleUpdateConfig((prev) => ({
                  ...prev,
                  contactSection: { ...prev.contactSection, ...patch },
                }))
              }
            />

            {sections.floatingWhatsApp && !isMobileCanvas && (
              <FloatingWhatsApp
                whatsappNumber={config.whatsappNumber}
                whatsappMessage={config.whatsappDefaultMessage}
                isEditorMode={isEditing}
              />
            )}
          </div>
        </div>

        {/* Right Inspector Sidebar (Desktop always visible in edit mode; Mobile toggleable) */}
        {isEditing && (
          <div className={mobileInspectorOpen ? 'block' : 'hidden lg:block'}>
            <InspectorSidebar
              doc={doc}
              mediaSettings={mediaSettings}
              onUpdateConfig={handleUpdateConfig}
              onUpdateMediaSettings={handleUpdateMediaSettings}
              onApplyWatermarkToGallery={handleApplyWatermarkToGallery}
              isApplyingWatermark={isApplyingWatermark}
              onUpdateTheme={handleUpdateTheme}
              onUpdateSections={handleUpdateSections}
              onOpenTemplates={() => setTemplatesOpen(true)}
              onEditHeroPhoto={() =>
                setPhotoTarget({
                  kind: 'hero',
                  imageUrl: config.hero.imageUrl,
                  title: 'Fotografía de Portada',
                  edition: 'color',
                  objectPosition: config.hero.objectPosition || '66% 50%',
                })
              }
              onEditPortfolioPhoto={(photo) =>
                setPhotoTarget({
                  kind: 'portfolio',
                  photoId: photo.id,
                  imageUrl: photo.imageUrl,
                  title: photo.title,
                  location: photo.location,
                  year: photo.year,
                  category: photo.category,
                  edition: photo.edition,
                  objectPosition: photo.objectPosition,
                  mediaType: photo.mediaType ?? 'photo',
                  videoUrl: photo.videoUrl ?? '',
                })
              }
              onAddPortfolioPhoto={handleAddPortfolioPhoto}
              onAddPortfolioVideo={handleAddPortfolioVideo}
              onDeletePortfolioPhoto={handleDeletePortfolioPhoto}
              onMovePortfolioPhoto={handleMovePortfolioPhoto}
              onEditReelPoster={(reel) =>
                setPhotoTarget({
                  kind: 'reel',
                  reelId: reel.id,
                  imageUrl: reel.posterUrl,
                  title: reel.title,
                  edition: 'color',
                  objectPosition: '50% 50%',
                })
              }
              onEditBeforeAfterPhoto={(slot) =>
                setPhotoTarget({
                  kind: 'beforeAfter',
                  beforeAfterSlot: slot,
                  imageUrl:
                    slot === 'before'
                      ? beforeAfterSection.beforeImageUrl
                      : beforeAfterSection.afterImageUrl,
                  title: slot === 'before' ? 'Foto Antes' : 'Foto Después',
                  edition: 'color',
                  objectPosition: '50% 50%',
                })
              }
            />
          </div>
        )}
      </div>

      {/* Modals */}
      <TemplatesModal
        isOpen={templatesOpen}
        activeTemplateId={doc.templateId}
        siteContent={config}
        customDefault={customDefault}
        onClose={() => setTemplatesOpen(false)}
        onSelectTemplate={handleSelectTemplate}
        onApplyCustomDefault={handleResetDefault}
        onClearCustomDefault={handleClearCustomDefault}
      />

      <PhotoPickerModal
        target={photoTarget}
        categories={portfolioCategories}
        mediaSettings={mediaSettings}
        onUpdateMediaSettings={handleUpdateMediaSettings}
        onClose={() => setPhotoTarget(null)}
        onApply={handleApplyPhotoEdit}
      />

      <ExportModal
        isOpen={exportOpen}
        documentState={doc}
        onClose={() => setExportOpen(false)}
        onImportDocument={(imported) => commitState(() => splitEditorDocument(imported))}
      />
    </div>
  );
}
