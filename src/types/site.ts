export type PortfolioCategory = string;
export type PortfolioFilter = 'Todo' | PortfolioCategory;

export type PortfolioMediaType = 'photo' | 'video';

export type DisplayFontId =
  | 'Cormorant Garamond'
  | 'Playfair Display'
  | 'Bodoni Moda'
  | 'Cinzel';

export type BodyFontId = 'Plus Jakarta Sans' | 'DM Sans';

export type HeroLayoutStyle = 'left' | 'center' | 'split';
export type PortfolioGridStyle = 'asymmetric' | 'columns3' | 'editorial2';
export type CornerRadiusStyle = 'sharp' | 'soft';

export type HeadingWeightStyle = '300' | '400' | '500' | '600';
export type HeadingFontStyle = 'normal' | 'italic';
export type HeadingTransformStyle = 'none' | 'uppercase';
export type HeadingScaleStyle = 'compact' | 'editorial' | 'monumental';
export type SectionAlignStyle = 'left' | 'center';
export type CardSurfaceStyle = 'bordered' | 'elevated' | 'minimal' | 'framed';
export type HeroOverlayStyle = 'editorial' | 'dramatic' | 'luminous' | 'vignette';
export type ServicesLayoutStyle = 'grid2' | 'grid4' | 'stacked';

export interface SiteTheme {
  id: string;
  name: string;
  mode: 'dark' | 'light';
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentInk: string;
  border: string;
  displayFont: DisplayFontId;
  bodyFont: BodyFontId;
  heroLayout: HeroLayoutStyle;
  gridStyle: PortfolioGridStyle;
  radius: CornerRadiusStyle;
  headingWeight?: HeadingWeightStyle;
  headingStyle?: HeadingFontStyle;
  headingTransform?: HeadingTransformStyle;
  headingTracking?: string;
  headingScale?: HeadingScaleStyle;
  sectionAlign?: SectionAlignStyle;
  cardStyle?: CardSurfaceStyle;
  overlayStyle?: HeroOverlayStyle;
  servicesLayout?: ServicesLayoutStyle;
}

export interface ActiveTemplateState {
  activeTemplateId: string;
  templateName: string;
  theme: SiteTheme;
  sections: SectionVisibility;
}

export interface SectionVisibility {
  portfolio: boolean;
  services: boolean;
  invitations: boolean;
  floatingWhatsApp: boolean;
}

export interface PortfolioPhoto {
  id: string;
  title: string;
  category: PortfolioCategory;
  location: string;
  year: string;
  imageUrl: string;
  layout: 'tall' | 'wide' | 'standard';
  edition?: 'color' | 'monochrome';
  objectPosition?: string;
  mediaType?: PortfolioMediaType;
  videoUrl?: string;
}

export interface ReelItem {
  id: string;
  title: string;
  category: string;
  videoUrl: string;
  posterUrl: string;
  durationLabel?: string;
}

export interface ReelsSectionConfig {
  enabled: boolean;
  kicker: string;
  heading: string;
  description: string;
  items: ReelItem[];
}

export interface BeforeAfterSectionConfig {
  enabled: boolean;
  kicker: string;
  heading: string;
  description: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeLabel: string;
  afterLabel: string;
  caption?: string;
}

export interface ServiceItem {
  id: string;
  number: string;
  title: string;
  description: string;
  detail: string;
  whatsappMessage: string;
}

export interface InvitationSpecimen {
  kicker: string;
  coupleNames: string;
  dateLabel: string;
  venueLabel: string;
}

export interface SiteMediaSettings {
  webpQuality: number;
  watermarkEnabled: boolean;
  watermarkText: string;
  watermarkOpacity: number;
  protectImages: boolean;
}

export interface SiteConfig {
  studioName: string;
  domain: string;
  tagline: string;
  location: string;
  email: string;
  whatsappNumber: string;
  whatsappDefaultMessage: string;
  social: {
    instagram: string;
    facebook: string;
  };
  digitalInvitations: {
    kicker: string;
    heading: string;
    description: string;
    demoUrl: string;
    whatsappMessage: string;
    specimen: InvitationSpecimen;
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    imageAlt: string;
    objectPosition?: string;
    videoEnabled?: boolean;
    videoUrl?: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
  };
  portfolioSection: {
    kicker: string;
    heading: string;
    description: string;
  };
  portfolioCategories?: string[];
  reelsSection?: ReelsSectionConfig;
  beforeAfterSection?: BeforeAfterSectionConfig;
  servicesSection: {
    kicker: string;
    heading: string;
    description: string;
  };
  contactSection: {
    kicker: string;
    heading: string;
    description: string;
    ctaLabel: string;
  };
  mediaSettings?: SiteMediaSettings;
  services: ServiceItem[];
  portfolio: PortfolioPhoto[];
}

export interface EditorDocument {
  templateId: string;
  templateName: string;
  config: SiteConfig;
  theme: SiteTheme;
  sections: SectionVisibility;
}

export type TemplateCategory =
  | 'Bodas de Lujo'
  | 'XV Años Alta Costura'
  | 'Retrato y Estudio'
  | 'Cine y Video'
  | 'Invitaciones Digitales'
  | 'Moda y Campañas'
  | 'Arquitectura y Espacios'
  | 'Destinos México y EE. UU.'
  | 'Minimalismo Monocromo'
  | 'Gala y Temporada';

export interface ImagTemplate {
  id: string;
  code: string;
  name: string;
  category: TemplateCategory;
  summary: string;
  theme: SiteTheme;
  sections: SectionVisibility;
  config: SiteConfig;
}
