import type { EditorDocument } from '../types/site';
import { exportStandaloneHtml, type ExportHtmlOptions } from './editor';

export interface ImageConvertOptions {
  maxWidth: number;
  quality: number;
  label: string;
}

export type ImageUrlConverter = (
  url: string,
  options: ImageConvertOptions
) => Promise<string | null>;

export interface FailedInlineImage {
  label: string;
  url: string;
}

export interface InlineDocumentImagesResult {
  document: EditorDocument;
  convertedCount: number;
  totalCount: number;
  failedImages: FailedInlineImage[];
}

export interface SelfContainedHtmlResult {
  html: string;
  convertedCount: number;
  totalCount: number;
  failedImages: FailedInlineImage[];
}

const HERO_MAX_WIDTH = 1600;
const PORTFOLIO_MAX_WIDTH = 1200;
const JPEG_QUALITY = 0.82;

/**
 * Scales dimensions down proportionally to fit within maxWidth without upscaling.
 */
export function computeScaledDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth: number
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(naturalWidth));
  const safeH = Math.max(1, Math.round(naturalHeight));
  if (safeW <= maxWidth) {
    return { width: safeW, height: safeH };
  }
  const ratio = maxWidth / safeW;
  return {
    width: maxWidth,
    height: Math.max(1, Math.round(safeH * ratio)),
  };
}

/**
 * Returns true if a URL is local/relative (/src/...) or an ephemeral browser blob: URL
 * that would break when index.html is uploaded standalone to Cloudflare Pages.
 */
export function isUnportableImageUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return (
    trimmed.startsWith('/src/') ||
    trimmed.startsWith('src/') ||
    trimmed.startsWith('./src/') ||
    trimmed.startsWith('blob:')
  );
}

/**
 * Creates a clean inline SVG data URL fallback so exported HTML never retains broken /src/ or blob: links.
 */
export function buildFallbackSvgDataUrl(label: string, bg = '#141414', accent = '#C8A97E'): string {
  const safeLabel = label.replace(/[<>&"']/g, '').slice(0, 48) || 'IMAG';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${bg}"/><rect x="36" y="36" width="1128" height="728" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2"/><text x="600" y="388" text-anchor="middle" fill="${accent}" font-family="Georgia, serif" font-size="34" letter-spacing="10">IMAG</text><text x="600" y="432" text-anchor="middle" fill="#A1A1AA" font-family="sans-serif" font-size="16">${safeLabel}</text></svg>`;
  if (typeof btoa === 'function') {
    const encoded = btoa(unescape(encodeURIComponent(svg)));
    return `data:image/svg+xml;base64,${encoded}`;
  }
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf-8').toString('base64')}`;
}

/**
 * Pure, testable orchestrator that walks all images in an EditorDocument (hero + all portfolio photos),
 * deduplicates conversions by (url, maxWidth), converts them via the supplied converter, and ensures
 * zero /src/... or blob:... references survive.
 */
export async function inlineDocumentImages(
  doc: EditorDocument,
  converter: ImageUrlConverter,
  onProgress?: (completed: number, total: number) => void
): Promise<InlineDocumentImagesResult> {
  const cloned = structuredClone(doc);
  const failedImages: FailedInlineImage[] = [];
  const cache = new Map<string, string | null>();

  const extraReelsCount = cloned.config.reelsSection?.enabled
    ? cloned.config.reelsSection.items.length
    : 0;
  const extraBeforeAfterCount = cloned.config.beforeAfterSection?.enabled ? 2 : 0;
  const totalCount = 1 + cloned.config.portfolio.length + extraReelsCount + extraBeforeAfterCount;
  let completed = 0;
  let convertedCount = 0;

  const processUrl = async (
    rawUrl: string,
    maxWidth: number,
    label: string
  ): Promise<string> => {
    const trimmed = (rawUrl || '').trim();
    const cacheKey = `${trimmed}::${maxWidth}`;

    let converted: string | null = null;
    if (!trimmed) {
      converted = null;
    } else if (cache.has(cacheKey)) {
      converted = cache.get(cacheKey) ?? null;
    } else {
      try {
        converted = await converter(trimmed, {
          maxWidth,
          quality: JPEG_QUALITY,
          label,
        });
      } catch {
        converted = null;
      }
      cache.set(cacheKey, converted);
    }

    completed += 1;
    onProgress?.(completed, totalCount);

    if (converted && converted.startsWith('data:image/')) {
      convertedCount += 1;
      return converted;
    }

    failedImages.push({ label, url: trimmed });
    if (isUnportableImageUrl(trimmed) || !trimmed) {
      return buildFallbackSvgDataUrl(label, cloned.theme.surface, cloned.theme.accent);
    }
    return trimmed;
  };

  cloned.config.hero.imageUrl = await processUrl(
    cloned.config.hero.imageUrl,
    HERO_MAX_WIDTH,
    'Foto principal de portada'
  );

  for (let i = 0; i < cloned.config.portfolio.length; i += 1) {
    const photo = cloned.config.portfolio[i];
    photo.imageUrl = await processUrl(
      photo.imageUrl,
      PORTFOLIO_MAX_WIDTH,
      photo.title || `Portafolio #${i + 1}`
    );
  }

  if (cloned.config.reelsSection?.enabled) {
    for (let i = 0; i < cloned.config.reelsSection.items.length; i += 1) {
      const reel = cloned.config.reelsSection.items[i];
      reel.posterUrl = await processUrl(
        reel.posterUrl,
        PORTFOLIO_MAX_WIDTH,
        reel.title || `Reel #${i + 1}`
      );
    }
  }

  if (cloned.config.beforeAfterSection?.enabled) {
    cloned.config.beforeAfterSection.beforeImageUrl = await processUrl(
      cloned.config.beforeAfterSection.beforeImageUrl,
      PORTFOLIO_MAX_WIDTH,
      cloned.config.beforeAfterSection.beforeLabel || 'Foto Antes'
    );
    cloned.config.beforeAfterSection.afterImageUrl = await processUrl(
      cloned.config.beforeAfterSection.afterImageUrl,
      PORTFOLIO_MAX_WIDTH,
      cloned.config.beforeAfterSection.afterLabel || 'Foto Después'
    );
  }

  return {
    document: cloned,
    convertedCount,
    totalCount,
    failedImages,
  };
}

function drawImageToJpegBase64(
  img: HTMLImageElement,
  maxWidth: number,
  quality: number
): string | null {
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) return null;

  const { width, height } = computeScaledDimensions(naturalW, naturalH, maxWidth);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Fill with obsidian background in case source image has alpha transparency
  ctx.fillStyle = '#0A0A0A';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  try {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    return dataUrl.startsWith('data:image/jpeg;base64,') ? dataUrl : null;
  } catch {
    return null;
  }
}

function loadHtmlImage(src: string, useAnonymousCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useAnonymousCors) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar la imagen: ${src}`));
    img.src = src;
  });
}

function isExternalHttpUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  if (typeof window === 'undefined') return true;
  try {
    return new URL(url).origin !== window.location.origin;
  } catch {
    return true;
  }
}

/**
 * Browser-side image converter: loads any local/relative path (/src/assets/...), blob:, data:,
 * or external http(s) URL into an offscreen <canvas>, resizes to <= maxWidth, and encodes to
 * JPEG (quality 0.82) as `data:image/jpeg;base64,...`.
 */
export async function convertImageUrlToJpegBase64(
  url: string,
  options: ImageConvertOptions
): Promise<string | null> {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const external = isExternalHttpUrl(trimmed);

  // Attempt 1: direct Image load -> canvas
  try {
    const img = await loadHtmlImage(trimmed, external);
    const encoded = drawImageToJpegBase64(img, options.maxWidth, options.quality);
    if (encoded) return encoded;
  } catch {
    // Fall through to fetch + blob fallback
  }

  // Attempt 2: fetch -> Blob -> ObjectURL -> Image -> canvas
  try {
    const response = await fetch(trimmed, {
      mode: external ? 'cors' : 'same-origin',
      credentials: external ? 'omit' : 'same-origin',
    });
    if (!response.ok) return null;
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await loadHtmlImage(objectUrl, false);
      return drawImageToJpegBase64(img, options.maxWidth, options.quality);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

/**
 * Generates a 100% self-contained standalone index.html with all images converted
 * and compressed to inline `data:image/jpeg;base64,...` data URLs.
 */
export async function buildSelfContainedHtml(
  doc: EditorDocument,
  options: ExportHtmlOptions & {
    onProgress?: (completed: number, total: number) => void;
  } = {}
): Promise<SelfContainedHtmlResult> {
  const inlined = await inlineDocumentImages(
    doc,
    convertImageUrlToJpegBase64,
    options.onProgress
  );
  const html = exportStandaloneHtml(inlined.document, {
    subdomain: options.subdomain,
    canonicalUrl: options.canonicalUrl,
  });

  return {
    html,
    convertedCount: inlined.convertedCount,
    totalCount: inlined.totalCount,
    failedImages: inlined.failedImages,
  };
}
