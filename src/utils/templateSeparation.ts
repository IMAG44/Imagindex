import type {
  ActiveTemplateState,
  CardSurfaceStyle,
  EditorDocument,
  HeadingFontStyle,
  HeadingScaleStyle,
  HeadingTransformStyle,
  HeadingWeightStyle,
  HeroOverlayStyle,
  ImagTemplate,
  SectionAlignStyle,
  ServicesLayoutStyle,
  SiteConfig,
  SiteTheme,
} from '../types/site';

export interface ResolvedThemeVisuals {
  headingWeight: HeadingWeightStyle;
  headingStyle: HeadingFontStyle;
  headingTransform: HeadingTransformStyle;
  headingTracking: string;
  headingScale: HeadingScaleStyle;
  sectionAlign: SectionAlignStyle;
  cardStyle: CardSurfaceStyle;
  overlayStyle: HeroOverlayStyle;
  servicesLayout: ServicesLayoutStyle;
  cardShadow: string;
  heroTitleClamp: string;
  sectionTitleSize: string;
}

/**
 * Resolves all visual/typographic design tokens for a SiteTheme, filling clean
 * defaults for legacy saved themes so existing records render identically.
 */
export function resolveThemeVisuals(theme: SiteTheme): ResolvedThemeVisuals {
  const isCinzel = theme.displayFont === 'Cinzel';
  const isBodoni = theme.displayFont === 'Bodoni Moda';

  const headingWeight: HeadingWeightStyle =
    theme.headingWeight ?? (isCinzel ? '400' : '300');
  const headingStyle: HeadingFontStyle = theme.headingStyle ?? 'normal';
  const headingTransform: HeadingTransformStyle =
    theme.headingTransform ?? (isCinzel ? 'uppercase' : 'none');
  const headingTracking =
    theme.headingTracking ?? (isCinzel ? '0.06em' : isBodoni ? '-0.02em' : '-0.01em');
  const headingScale: HeadingScaleStyle = theme.headingScale ?? 'editorial';
  const sectionAlign: SectionAlignStyle =
    theme.sectionAlign ?? (theme.heroLayout === 'center' ? 'center' : 'left');
  const cardStyle: CardSurfaceStyle = theme.cardStyle ?? 'bordered';
  const overlayStyle: HeroOverlayStyle =
    theme.overlayStyle ?? (theme.mode === 'light' ? 'luminous' : 'editorial');
  const servicesLayout: ServicesLayoutStyle = theme.servicesLayout ?? 'grid2';

  const cardShadow =
    cardStyle === 'elevated'
      ? theme.mode === 'light'
        ? '0 18px 42px -18px rgba(17, 17, 17, 0.16)'
        : '0 22px 48px -20px rgba(0, 0, 0, 0.72)'
      : cardStyle === 'framed'
        ? `inset 0 0 0 1px color-mix(in srgb, ${theme.accent} 32%, transparent)`
        : 'none';

  const heroTitleClamp =
    headingScale === 'monumental'
      ? 'clamp(2.65rem, 5.8vw, 4.85rem)'
      : headingScale === 'compact'
        ? 'clamp(2.15rem, 4.2vw, 3.65rem)'
        : 'clamp(2.4rem, 5.2vw, 4.35rem)';

  const sectionTitleSize =
    headingScale === 'monumental'
      ? 'clamp(2.35rem, 4.4vw, 3.6rem)'
      : headingScale === 'compact'
        ? 'clamp(1.9rem, 3.4vw, 2.75rem)'
        : 'clamp(2.15rem, 3.8vw, 3.1rem)';

  return {
    headingWeight,
    headingStyle,
    headingTransform,
    headingTracking,
    headingScale,
    sectionAlign,
    cardStyle,
    overlayStyle,
    servicesLayout,
    cardShadow,
    heroTitleClamp,
    sectionTitleSize,
  };
}

/**
 * Applies ONLY the visual design (templateId, templateName, theme) from a chosen template
 * while guaranteeing that 100% of the user's current siteContent (photos, texts, services,
 * portfolio, WhatsApp links, invitations link, social URLs, contact info) and section toggles
 * remain untouched.
 */
export function applyTemplateDesignOnly(
  currentContent: SiteConfig,
  currentTemplate: ActiveTemplateState,
  targetTemplate: Pick<ImagTemplate, 'id' | 'name' | 'theme'>
): { siteContent: SiteConfig; templateState: ActiveTemplateState } {
  return {
    siteContent: currentContent,
    templateState: {
      activeTemplateId: targetTemplate.id,
      templateName: targetTemplate.name,
      theme: { ...targetTemplate.theme },
      sections: { ...currentTemplate.sections },
    },
  };
}

/**
 * Combines separated siteContent + activeTemplateState into an EditorDocument
 * for rendering, exporting, and publishing.
 */
export function composeEditorDocument(
  siteContent: SiteConfig,
  templateState: ActiveTemplateState
): EditorDocument {
  return {
    templateId: templateState.activeTemplateId,
    templateName: templateState.templateName,
    config: siteContent,
    theme: templateState.theme,
    sections: templateState.sections,
  };
}

/**
 * Splits a legacy combined EditorDocument into separated siteContent and activeTemplateState.
 */
export function splitEditorDocument(doc: EditorDocument): {
  siteContent: SiteConfig;
  templateState: ActiveTemplateState;
} {
  return {
    siteContent: structuredClone(doc.config),
    templateState: {
      activeTemplateId: doc.templateId,
      templateName: doc.templateName,
      theme: { ...doc.theme },
      sections: { ...doc.sections },
    },
  };
}
