import type {
  BeforeAfterSectionConfig,
  PortfolioPhoto,
  ReelsSectionConfig,
  SiteConfig,
} from '../types/site';
import { computeScaledDimensions } from './htmlPackager';
import {
  IMAGE_MAX_WIDTHS,
  clampWebpQuality,
  estimateImageDataBytes,
  type ImageOptimizationSection,
  type ProcessedImageResult,
} from './imageOptimization';

export const DEFAULT_PORTFOLIO_CATEGORIES: readonly string[] = [
  'Bodas',
  'XV Años',
  'Editorial',
  'Video / Drone',
  'Destino',
] as const;

export type VideoProvider = 'youtube' | 'vimeo' | 'direct';

export interface ParsedVideoSource {
  provider: VideoProvider;
  id?: string;
  /** Embed URL for interactive Lightbox playback (autoplay=1, controls visible). */
  embedUrl?: string;
  /** Silent looping background embed URL for Hero Video. */
  backgroundEmbedUrl?: string;
  /** Direct MP4/WebM/MOV media URL when provider === 'direct'. */
  directUrl?: string;
  /** Auto-derived poster thumbnail for YouTube videos. */
  thumbnailUrl?: string;
}

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID_PATTERN = /^\d{4,15}$/;
const DIRECT_VIDEO_EXT_PATTERN = /\.(mp4|webm|m4v|mov|ogv)(\?|#|$)/i;

/**
 * Strictly parses and validates a user-supplied video URL into a safe, allowlisted
 * YouTube, Vimeo, or direct MP4/WebM source. Rejects javascript:, data:, and unsafe URLs.
 */
export function parseVideoSource(rawUrl?: string | null): ParsedVideoSource | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  // Reject dangerous or non-URL schemes immediately
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }

  // Allow safe relative video paths (e.g. ./assets/clip.mp4 or /videos/clip.webm)
  if (
    (trimmed.startsWith('/') || trimmed.startsWith('./')) &&
    !trimmed.startsWith('//') &&
    !trimmed.includes('..') &&
    DIRECT_VIDEO_EXT_PATTERN.test(trimmed)
  ) {
    return {
      provider: 'direct',
      directUrl: trimmed,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const segments = parsed.pathname.split('/').filter(Boolean);

  // YouTube (watch, shorts, embed, live, youtu.be)
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'youtu.be'
  ) {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = segments[0] || '';
    } else if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v') || '';
    } else if (
      segments[0] === 'embed' ||
      segments[0] === 'shorts' ||
      segments[0] === 'live' ||
      segments[0] === 'v'
    ) {
      videoId = segments[1] || '';
    }

    if (!YOUTUBE_ID_PATTERN.test(videoId)) return null;

    return {
      provider: 'youtube',
      id: videoId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
      backgroundEmbedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3`,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  }

  // Vimeo (vimeo.com/123456, vimeo.com/channels/x/123456, player.vimeo.com/video/123456)
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    let videoId = '';
    for (let i = segments.length - 1; i >= 0; i -= 1) {
      if (VIMEO_ID_PATTERN.test(segments[i])) {
        videoId = segments[i];
        break;
      }
    }
    if (!videoId) return null;

    return {
      provider: 'vimeo',
      id: videoId,
      embedUrl: `https://player.vimeo.com/video/${videoId}?autoplay=1&title=0&byline=0&portrait=0&dnt=1`,
      backgroundEmbedUrl: `https://player.vimeo.com/video/${videoId}?background=1&autoplay=1&muted=1&loop=1&dnt=1`,
    };
  }

  // Direct MP4 / WebM / MOV stream URL (https/http)
  if (DIRECT_VIDEO_EXT_PATTERN.test(parsed.pathname)) {
    return {
      provider: 'direct',
      directUrl: parsed.toString(),
    };
  }

  return null;
}

/**
 * Returns true if the browser/device requests data saving or reduced motion,
 * signaling Hero Video to keep only the instant static poster image.
 */
export function shouldPreferHeroPosterFallback(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (conn?.saveData) return true;
  if (conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') return true;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return true;
  }
  return false;
}

/**
 * Resolves the editable list of portfolio categories while preserving any categories
 * already assigned to saved portfolio items.
 */
export function resolvePortfolioCategories(
  config?: Pick<SiteConfig, 'portfolioCategories' | 'portfolio'>
): string[] {
  const base =
    Array.isArray(config?.portfolioCategories) && config.portfolioCategories.length > 0
      ? config.portfolioCategories
      : [...DEFAULT_PORTFOLIO_CATEGORIES];

  const seen = new Set<string>();
  const result: string[] = [];

  const pushUnique = (raw: string) => {
    const clean = raw.trim().slice(0, 36);
    if (!clean || clean.toLowerCase() === 'todo') return;
    if (!seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      result.push(clean);
    }
  };

  for (const cat of base) {
    if (typeof cat === 'string') pushUnique(cat);
  }
  for (const item of config?.portfolio ?? []) {
    if (typeof item.category === 'string') pushUnique(item.category);
  }

  return result.length > 0 ? result : [...DEFAULT_PORTFOLIO_CATEGORIES];
}

/**
 * Builds the filter tabs list for the live & published portfolio.
 * Always starts with 'Todo' and includes all active categories that exist on items
 * (plus configured categories in edit mode).
 */
export function buildPortfolioFilterTabs(
  photos: readonly PortfolioPhoto[],
  configuredCategories: readonly string[],
  includeEmptyCategories = false
): string[] {
  const result: string[] = ['Todo'];
  const seen = new Set<string>(['todo']);

  const addIfNew = (cat: string) => {
    const clean = cat.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  for (const cat of configuredCategories) {
    if (includeEmptyCategories || photos.some((p) => p.category === cat)) {
      addIfNew(cat);
    }
  }
  for (const photo of photos) {
    addIfNew(photo.category);
  }

  return result;
}

/**
 * Resolves the optional Vertical 9:16 Reels carousel config with safe defaults.
 * Disabled by default so existing saved sites stay visually unchanged until enabled.
 */
export function resolveReelsSection(
  config?: Pick<SiteConfig, 'reelsSection' | 'portfolio' | 'hero'>
): ReelsSectionConfig {
  const existing = config?.reelsSection;
  const fallbackPoster1 = config?.portfolio?.[0]?.imageUrl || config?.hero?.imageUrl || '';
  const fallbackPoster2 = config?.portfolio?.[1]?.imageUrl || fallbackPoster1;
  const fallbackPoster3 = config?.portfolio?.[2]?.imageUrl || fallbackPoster1;

  if (existing) {
    return {
      enabled: Boolean(existing.enabled),
      kicker: existing.kicker || 'Cine Vertical · 9:16',
      heading: existing.heading || 'Reels editoriales en movimiento',
      description:
        existing.description ||
        'Fragmentos verticales pensados para revivir la atmósfera de cada evento en segundos.',
      items: Array.isArray(existing.items) ? existing.items : [],
    };
  }

  return {
    enabled: false,
    kicker: 'Cine Vertical · 9:16',
    heading: 'Reels editoriales en movimiento',
    description:
      'Fragmentos verticales pensados para revivir la atmósfera de cada evento en segundos.',
    items: [
      {
        id: 'reel-1',
        title: 'Primer baile en Hacienda',
        category: 'Bodas',
        videoUrl: '',
        posterUrl: fallbackPoster1,
        durationLabel: '0:24',
      },
      {
        id: 'reel-2',
        title: 'Editorial XV Años',
        category: 'XV Años',
        videoUrl: '',
        posterUrl: fallbackPoster2,
        durationLabel: '0:18',
      },
      {
        id: 'reel-3',
        title: 'Drone al atardecer',
        category: 'Video / Drone',
        videoUrl: '',
        posterUrl: fallbackPoster3,
        durationLabel: '0:30',
      },
    ],
  };
}

/**
 * Resolves the optional Before / After photo editing comparison block with safe defaults.
 * Disabled by default so existing saved sites stay visually unchanged until enabled.
 */
export function resolveBeforeAfterSection(
  config?: Pick<SiteConfig, 'beforeAfterSection' | 'portfolio' | 'hero'>
): BeforeAfterSectionConfig {
  const existing = config?.beforeAfterSection;
  const fallbackBefore = config?.portfolio?.[4]?.imageUrl || config?.hero?.imageUrl || '';
  const fallbackAfter = config?.portfolio?.[0]?.imageUrl || config?.hero?.imageUrl || '';

  if (existing) {
    return {
      enabled: Boolean(existing.enabled),
      kicker: existing.kicker || 'Dirección de Color y Retoque',
      heading: existing.heading || 'Antes y después de nuestra edición',
      description:
        existing.description ||
        'Desliza el divisor para comparar la toma original en cámara frente al revelado editorial final de IMAG.',
      beforeImageUrl: existing.beforeImageUrl || fallbackBefore,
      afterImageUrl: existing.afterImageUrl || fallbackAfter,
      beforeLabel: existing.beforeLabel || 'Antes · Toma original',
      afterLabel: existing.afterLabel || 'Después · Edición IMAG',
      caption: existing.caption || 'Colorización natural con contraste editorial atemporal.',
    };
  }

  return {
    enabled: false,
    kicker: 'Dirección de Color y Retoque',
    heading: 'Antes y después de nuestra edición',
    description:
      'Desliza el divisor para comparar la toma original en cámara frente al revelado editorial final de IMAG.',
    beforeImageUrl: fallbackBefore,
    afterImageUrl: fallbackAfter,
    beforeLabel: 'Antes · Toma original',
    afterLabel: 'Después · Edición IMAG',
    caption: 'Colorización natural con contraste editorial atemporal.',
  };
}

/**
 * Formats seconds into a clean timecode like "00:12.4".
 */
export function formatVideoTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const wholeSecs = Math.floor(secs);
  const tenths = Math.floor((secs - wholeSecs) * 10);
  return `${String(mins).padStart(2, '0')}:${String(wholeSecs).padStart(2, '0')}.${tenths}`;
}

/**
 * Captures the exact current frame of a local HTMLVideoElement into a WebP data URL
 * scaled proportionally to the chosen section max width (1920 / 1200 / 600).
 */
export function captureVideoFrameToWebP(
  video: HTMLVideoElement,
  section: ImageOptimizationSection,
  qualityPercent = 82
): ProcessedImageResult | null {
  const naturalW = video.videoWidth;
  const naturalH = video.videoHeight;
  if (!naturalW || !naturalH) return null;

  const maxWidth = IMAGE_MAX_WIDTHS[section];
  const { width, height } = computeScaledDimensions(naturalW, naturalH, maxWidth);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0A0A0A';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(video, 0, 0, width, height);

  const q = clampWebpQuality(qualityPercent) / 100;
  try {
    let dataUrl = canvas.toDataURL('image/webp', q);
    let mimeType = 'image/webp';
    if (!dataUrl.startsWith('data:image/webp;base64,')) {
      dataUrl = canvas.toDataURL('image/jpeg', q);
      mimeType = 'image/jpeg';
    }
    return {
      dataUrl,
      mimeType,
      width,
      height,
      bytes: estimateImageDataBytes(dataUrl),
    };
  } catch {
    return null;
  }
}
