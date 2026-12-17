import type { EditorDocument, SiteConfig, SiteMediaSettings } from '../types/site';
import { computeScaledDimensions, isUnportableImageUrl, buildFallbackSvgDataUrl } from './htmlPackager';

export type ImageOptimizationSection = 'hero' | 'gallery' | 'thumbnail';

export const IMAGE_MAX_WIDTHS: Record<ImageOptimizationSection, number> = {
  hero: 1920,
  gallery: 1200,
  thumbnail: 600,
};

export const DEFAULT_MEDIA_SETTINGS: SiteMediaSettings = {
  webpQuality: 82,
  watermarkEnabled: false,
  watermarkText: 'IMAG',
  watermarkOpacity: 28,
  protectImages: false,
};

export interface ProcessedImageResult {
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  bytes: number;
}

export interface PublishAssetFile {
  path: string;
  contentBase64: string;
  mimeType: string;
  bytes: number;
}

export interface PageWeightImageEntry {
  id: string;
  label: string;
  section: 'Portada' | 'Galería';
  bytes: number;
  isExternal: boolean;
}

export type PageWeightStatus = 'green' | 'yellow' | 'red';

export interface PageWeightReport {
  totalBytes: number;
  totalMB: number;
  formattedTotal: string;
  status: PageWeightStatus;
  statusLabel: string;
  estimated4gSeconds: number;
  formatted4gTime: string;
  heaviestImage: PageWeightImageEntry | null;
  images: PageWeightImageEntry[];
}

export interface PreparePublishAssetsResult {
  document: EditorDocument;
  assets: PublishAssetFile[];
  lqipBySrc: Record<string, string>;
  convertedCount: number;
  preservedExternalCount: number;
  failedImages: Array<{ label: string; url: string }>;
}

export function clampWebpQuality(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return DEFAULT_MEDIA_SETTINGS.webpQuality;
  return Math.min(90, Math.max(70, Math.round(value)));
}

export function clampWatermarkOpacity(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return DEFAULT_MEDIA_SETTINGS.watermarkOpacity;
  }
  return Math.min(60, Math.max(10, Math.round(value)));
}

export function resolveMediaSettings(config?: Pick<SiteConfig, 'mediaSettings'>): SiteMediaSettings {
  const raw = config?.mediaSettings;
  return {
    webpQuality: clampWebpQuality(raw?.webpQuality),
    watermarkEnabled: Boolean(raw?.watermarkEnabled),
    watermarkText:
      typeof raw?.watermarkText === 'string' && raw.watermarkText.trim()
        ? raw.watermarkText.trim().slice(0, 32)
        : DEFAULT_MEDIA_SETTINGS.watermarkText,
    watermarkOpacity: clampWatermarkOpacity(raw?.watermarkOpacity),
    protectImages: Boolean(raw?.protectImages),
  };
}

/**
 * Formats a click/drag focal coordinate into a CSS object-position value like "50% 25%".
 */
export function formatFocalPoint(xPercent: number, yPercent: number): string {
  const x = Math.min(100, Math.max(0, Math.round(xPercent)));
  const y = Math.min(100, Math.max(0, Math.round(yPercent)));
  return `${x}% ${y}%`;
}

/**
 * Parses any CSS object-position string ("50% 25%", "66% center", "center 20%", "top right")
 * into normalized 0..100 percentages for rendering the interactive focal crosshair.
 */
export function parseFocalPoint(objectPosition?: string): { x: number; y: number } {
  if (!objectPosition || !objectPosition.trim()) {
    return { x: 50, y: 50 };
  }

  const tokens = objectPosition.trim().toLowerCase().split(/\s+/);
  const parseAxis = (token: string | undefined, axis: 'x' | 'y'): number => {
    if (!token || token === 'center') return 50;
    if (axis === 'x') {
      if (token === 'left') return 0;
      if (token === 'right') return 100;
    } else {
      if (token === 'top') return 0;
      if (token === 'bottom') return 100;
    }
    const match = token.match(/^(-?\d+(?:\.\d+)?)%$/);
    if (match) {
      return Math.min(100, Math.max(0, Math.round(Number(match[1]))));
    }
    return 50;
  };

  if (tokens.length === 1) {
    const single = tokens[0];
    if (single === 'top') return { x: 50, y: 0 };
    if (single === 'bottom') return { x: 50, y: 100 };
    if (single === 'left') return { x: 0, y: 50 };
    if (single === 'right') return { x: 100, y: 50 };
    return { x: parseAxis(single, 'x'), y: 50 };
  }

  return {
    x: parseAxis(tokens[0], 'x'),
    y: parseAxis(tokens[1], 'y'),
  };
}

/**
 * Computes exact decoded byte size of a data: URL or estimates byte size for local/external URLs.
 */
export function estimateImageDataBytes(url: string, section: 'Portada' | 'Galería' = 'Galería'): number {
  const trimmed = (url || '').trim();
  if (!trimmed) return 0;

  if (trimmed.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx === -1) return trimmed.length;
    const header = trimmed.slice(0, commaIdx);
    const payload = trimmed.slice(commaIdx + 1);
    if (header.includes(';base64')) {
      const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
      return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
    }
    return payload.length;
  }

  // Reasonable baseline estimates for optimized WebP / bundled imagery when not yet inline
  return section === 'Portada' ? 240_000 : 145_000;
}

export function formatBytesShort(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Analyzes total estimated page weight (HTML/CSS/fonts + portada + galería),
 * assigns traffic-light status (green < 3MB, yellow 3-8MB, red > 8MB),
 * estimates 4G load time, and identifies the heaviest image.
 */
export function analyzePageWeight(
  config: SiteConfig,
  measuredBytesByUrl: Record<string, number> = {}
): PageWeightReport {
  const BASE_HTML_CSS_BYTES = 48_000;
  const images: PageWeightImageEntry[] = [];

  const getBytes = (url: string, section: 'Portada' | 'Galería') => {
    const measured = measuredBytesByUrl[url];
    if (typeof measured === 'number' && measured > 0) return measured;
    return estimateImageDataBytes(url, section);
  };

  if (config.hero.imageUrl) {
    images.push({
      id: 'hero',
      label: 'Portada principal',
      section: 'Portada',
      bytes: getBytes(config.hero.imageUrl, 'Portada'),
      isExternal: /^https?:\/\//i.test(config.hero.imageUrl.trim()),
    });
  }

  config.portfolio.forEach((photo, idx) => {
    if (!photo.imageUrl) return;
    images.push({
      id: photo.id || `portfolio-${idx + 1}`,
      label: photo.title || `Galería #${idx + 1}`,
      section: 'Galería',
      bytes: getBytes(photo.imageUrl, 'Galería'),
      isExternal: /^https?:\/\//i.test(photo.imageUrl.trim()),
    });
  });

  if (config.reelsSection?.enabled) {
    config.reelsSection.items.forEach((reel, idx) => {
      if (!reel.posterUrl) return;
      images.push({
        id: `reel-${reel.id || idx + 1}`,
        label: `Reel: ${reel.title || `#${idx + 1}`}`,
        section: 'Galería',
        bytes: getBytes(reel.posterUrl, 'Galería'),
        isExternal: /^https?:\/\//i.test(reel.posterUrl.trim()),
      });
    });
  }

  if (config.beforeAfterSection?.enabled) {
    if (config.beforeAfterSection.beforeImageUrl) {
      images.push({
        id: 'before-after-before',
        label: config.beforeAfterSection.beforeLabel || 'Antes',
        section: 'Galería',
        bytes: getBytes(config.beforeAfterSection.beforeImageUrl, 'Galería'),
        isExternal: /^https?:\/\//i.test(config.beforeAfterSection.beforeImageUrl.trim()),
      });
    }
    if (config.beforeAfterSection.afterImageUrl) {
      images.push({
        id: 'before-after-after',
        label: config.beforeAfterSection.afterLabel || 'Después',
        section: 'Galería',
        bytes: getBytes(config.beforeAfterSection.afterImageUrl, 'Galería'),
        isExternal: /^https?:\/\//i.test(config.beforeAfterSection.afterImageUrl.trim()),
      });
    }
  }

  // Deduplicate identical URLs when estimating network transfer
  const seenUrls = new Set<string>();
  let uniqueImageBytes = 0;
  const addUnique = (url: string | undefined, entryId: string) => {
    if (!url || seenUrls.has(url)) return;
    seenUrls.add(url);
    const entry = images.find((item) => item.id === entryId);
    uniqueImageBytes += entry?.bytes ?? 0;
  };

  addUnique(config.hero.imageUrl, 'hero');
  config.portfolio.forEach((photo, idx) => {
    addUnique(photo.imageUrl, photo.id || `portfolio-${idx + 1}`);
  });
  if (config.reelsSection?.enabled) {
    config.reelsSection.items.forEach((reel, idx) => {
      addUnique(reel.posterUrl, `reel-${reel.id || idx + 1}`);
    });
  }
  if (config.beforeAfterSection?.enabled) {
    addUnique(config.beforeAfterSection.beforeImageUrl, 'before-after-before');
    addUnique(config.beforeAfterSection.afterImageUrl, 'before-after-after');
  }

  const totalBytes = BASE_HTML_CSS_BYTES + uniqueImageBytes;
  const totalMB = totalBytes / (1024 * 1024);

  let status: PageWeightStatus = 'green';
  let statusLabel = 'Rápida';
  if (totalMB > 8) {
    status = 'red';
    statusLabel = 'Pesada';
  } else if (totalMB >= 3) {
    status = 'yellow';
    statusLabel = 'Moderada';
  }

  // Standard 4G effective throughput (~1.5 MB/s = 12 Mbps) + 0.35s connection handshake
  const estimated4gSeconds = Number((0.35 + totalMB / 1.5).toFixed(1));
  const formatted4gTime =
    estimated4gSeconds < 1 ? '< 1s en 4G' : `~${estimated4gSeconds.toFixed(1)}s en 4G`;

  let heaviestImage: PageWeightImageEntry | null = null;
  for (const entry of images) {
    if (!heaviestImage || entry.bytes > heaviestImage.bytes) {
      heaviestImage = entry;
    }
  }

  return {
    totalBytes,
    totalMB: Number(totalMB.toFixed(2)),
    formattedTotal: formatBytesShort(totalBytes),
    status,
    statusLabel,
    estimated4gSeconds,
    formatted4gTime,
    heaviestImage,
    images,
  };
}

/**
 * Deterministic short hash (FNV-1a 32-bit hex) for stable, collision-resistant asset filenames.
 */
export function shortContentHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function slugifyAssetBaseName(label: string, fallback: string): string {
  const cleaned = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return cleaned || fallback;
}

export function isExternalHttpsImageUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!/^https:\/\//i.test(trimmed)) return false;
  if (typeof window === 'undefined') return true;
  try {
    return new URL(trimmed).origin !== window.location.origin;
  } catch {
    return true;
  }
}

export function parseDataImageUrl(
  dataUrl: string
): { mimeType: string; extension: 'webp' | 'jpg' | 'png' | 'svg'; base64: string; bytes: number } | null {
  const match = dataUrl.match(/^data:(image\/(webp|jpeg|jpg|png|svg\+xml));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const subtype = match[2].toLowerCase();
  const base64 = match[3].replace(/\s+/g, '');
  const extension: 'webp' | 'jpg' | 'png' | 'svg' =
    subtype === 'webp'
      ? 'webp'
      : subtype === 'png'
        ? 'png'
        : subtype === 'svg+xml'
          ? 'svg'
          : 'jpg';
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const bytes = Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
  return { mimeType, extension, base64, bytes };
}

function drawWatermarkOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  opacityPercent: number
): void {
  const cleanText = text.trim() || 'IMAG';
  const alpha = clampWatermarkOpacity(opacityPercent) / 100;
  const fontSize = Math.max(16, Math.round(Math.min(width, height) * 0.036));
  const marginX = Math.max(20, Math.round(width * 0.032));
  const marginY = Math.max(18, Math.round(height * 0.035));

  ctx.save();
  ctx.font = `500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.shadowColor = `rgba(0, 0, 0, ${Math.min(0.65, alpha * 1.4)})`;
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = `rgba(245, 245, 240, ${alpha})`;

  // Discreet editorial letter-spaced text
  const spaced = cleanText.split('').join(' ');
  ctx.fillText(spaced, width - marginX, height - marginY);
  ctx.restore();
}

function loadBrowserImage(src: string, useAnonymousCors: boolean): Promise<HTMLImageElement> {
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

function encodeCanvasToWebP(
  canvas: HTMLCanvasElement,
  qualityPercent: number
): { dataUrl: string; mimeType: string } {
  const q = clampWebpQuality(qualityPercent) / 100;
  const webpUrl = canvas.toDataURL('image/webp', q);
  if (webpUrl.startsWith('data:image/webp;base64,')) {
    return { dataUrl: webpUrl, mimeType: 'image/webp' };
  }
  // Fallback only if browser lacks WebP encoder
  const jpegUrl = canvas.toDataURL('image/jpeg', q);
  return { dataUrl: jpegUrl, mimeType: 'image/jpeg' };
}

function renderImageElementToWebP(
  img: HTMLImageElement,
  section: ImageOptimizationSection,
  qualityPercent: number,
  watermark?: { enabled: boolean; text: string; opacityPercent: number }
): ProcessedImageResult | null {
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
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
  ctx.drawImage(img, 0, 0, width, height);

  if (section === 'gallery' && watermark?.enabled) {
    drawWatermarkOnCanvas(ctx, width, height, watermark.text, watermark.opacityPercent);
  }

  try {
    const { dataUrl, mimeType } = encodeCanvasToWebP(canvas, qualityPercent);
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

/**
 * Generates a tiny (~28px wide) blurred WebP/JPEG placeholder data URL for instant blur-up rendering.
 */
function renderLqipDataUrl(img: HTMLImageElement): string | null {
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) return null;

  const { width, height } = computeScaledDimensions(naturalW, naturalH, 28);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, width, height);

  try {
    const webp = canvas.toDataURL('image/webp', 0.45);
    if (webp.startsWith('data:image/webp;base64,')) return webp;
    return canvas.toDataURL('image/jpeg', 0.45);
  } catch {
    return null;
  }
}

/**
 * Browser-side File -> WebP optimizer (100% client-side via <canvas>).
 * Resizes proportionally to 1920px (hero), 1200px (gallery), or 600px (thumbnail).
 */
export async function optimizeFileToWebP(
  file: File,
  options: {
    section: ImageOptimizationSection;
    qualityPercent?: number;
    watermark?: { enabled: boolean; text: string; opacityPercent: number };
  }
): Promise<ProcessedImageResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadBrowserImage(objectUrl, false);
    const rendered = renderImageElementToWebP(
      img,
      options.section,
      clampWebpQuality(options.qualityPercent),
      options.watermark
    );
    if (!rendered) {
      throw new Error('No se pudo procesar la imagen en el navegador.');
    }
    return rendered;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Browser-side URL/DataURL -> WebP optimizer + optional LQIP generator.
 */
export async function optimizeUrlToWebP(
  url: string,
  options: {
    section: ImageOptimizationSection;
    qualityPercent?: number;
    watermark?: { enabled: boolean; text: string; opacityPercent: number };
    includeLqip?: boolean;
  }
): Promise<{ dataUrl: string; lqipDataUrl: string | null } | null> {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;
  const external = isExternalHttpsImageUrl(trimmed);

  const tryFromImage = (img: HTMLImageElement) => {
    const rendered = renderImageElementToWebP(
      img,
      options.section,
      clampWebpQuality(options.qualityPercent),
      options.watermark
    );
    if (!rendered) return null;
    const lqipDataUrl = options.includeLqip ? renderLqipDataUrl(img) : null;
    return { dataUrl: rendered.dataUrl, lqipDataUrl };
  };

  try {
    const img = await loadBrowserImage(trimmed, external);
    const result = tryFromImage(img);
    if (result) return result;
  } catch {
    // Fall through to fetch + blob
  }

  try {
    const response = await fetch(trimmed, {
      mode: external ? 'cors' : 'same-origin',
      credentials: external ? 'omit' : 'same-origin',
    });
    if (!response.ok) return null;
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await loadBrowserImage(objectUrl, false);
      return tryFromImage(img);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

export type PublishImageOptimizer = (
  url: string,
  options: {
    section: ImageOptimizationSection;
    qualityPercent: number;
    label: string;
    includeLqip: boolean;
  }
) => Promise<{ dataUrl: string; lqipDataUrl?: string | null } | null>;

/**
 * Pure, testable publisher asset extractor:
 * - Preserves external `https://` URLs intact.
 * - Converts local/uploaded/data images to optimized WebP assets inside `assets/`.
 * - Deduplicates identical images and rewrites document URLs to `./assets/<name>.webp`.
 * - Produces lightweight LQIP blur-up map for non-hero gallery images.
 */
export async function prepareDocumentForGitHubAssetsPublish(
  doc: EditorDocument,
  optimizer: PublishImageOptimizer,
  onProgress?: (completed: number, total: number) => void
): Promise<PreparePublishAssetsResult> {
  const cloned = structuredClone(doc);
  const mediaSettings = resolveMediaSettings(cloned.config);
  const assets: PublishAssetFile[] = [];
  const lqipBySrc: Record<string, string> = {};
  const failedImages: Array<{ label: string; url: string }> = [];

  const pathBySourceKey = new Map<string, string>();
  const usedPaths = new Set<string>();

  const extraReelsCount = cloned.config.reelsSection?.enabled
    ? cloned.config.reelsSection.items.length
    : 0;
  const extraBeforeAfterCount = cloned.config.beforeAfterSection?.enabled ? 2 : 0;
  const totalCount = 1 + cloned.config.portfolio.length + extraReelsCount + extraBeforeAfterCount;
  let completed = 0;
  let convertedCount = 0;
  let preservedExternalCount = 0;

  const processEntry = async (
    rawUrl: string,
    section: 'hero' | 'gallery',
    label: string,
    fallbackSlug: string
  ): Promise<string> => {
    const trimmed = (rawUrl || '').trim();

    // Respect external https:// URLs intact as requested
    if (isExternalHttpsImageUrl(trimmed)) {
      preservedExternalCount += 1;
      completed += 1;
      onProgress?.(completed, totalCount);
      return trimmed;
    }

    const sourceKey = `${section}::${trimmed}`;
    if (pathBySourceKey.has(sourceKey)) {
      completed += 1;
      onProgress?.(completed, totalCount);
      return pathBySourceKey.get(sourceKey)!;
    }

    let optimized: { dataUrl: string; lqipDataUrl?: string | null } | null = null;
    if (trimmed) {
      try {
        optimized = await optimizer(trimmed, {
          section,
          qualityPercent: mediaSettings.webpQuality,
          label,
          includeLqip: section === 'gallery',
        });
      } catch {
        optimized = null;
      }
    }

    // If optimizer returned null but input is already a valid data:image/* URL, extract it directly
    let dataUrlToExtract = optimized?.dataUrl ?? null;
    if (!dataUrlToExtract && trimmed.startsWith('data:image/')) {
      dataUrlToExtract = trimmed;
    }

    const parsed = dataUrlToExtract ? parseDataImageUrl(dataUrlToExtract) : null;
    completed += 1;
    onProgress?.(completed, totalCount);

    if (!parsed) {
      failedImages.push({ label, url: trimmed });
      if (isUnportableImageUrl(trimmed) || !trimmed) {
        return buildFallbackSvgDataUrl(label, cloned.theme.surface, cloned.theme.accent);
      }
      return trimmed;
    }

    const slug = slugifyAssetBaseName(label, fallbackSlug);
    const hash = shortContentHash(`${section}:${parsed.base64.slice(0, 2048)}:${parsed.base64.length}`);
    let repoPath = `assets/${slug}-${hash}.${parsed.extension}`;
    let counter = 2;
    while (usedPaths.has(repoPath)) {
      repoPath = `assets/${slug}-${hash}-${counter}.${parsed.extension}`;
      counter += 1;
    }

    usedPaths.add(repoPath);
    const relativeHref = `./${repoPath}`;
    pathBySourceKey.set(sourceKey, relativeHref);
    assets.push({
      path: repoPath,
      contentBase64: parsed.base64,
      mimeType: parsed.mimeType,
      bytes: parsed.bytes,
    });

    if (optimized?.lqipDataUrl && optimized.lqipDataUrl.startsWith('data:image/')) {
      lqipBySrc[relativeHref] = optimized.lqipDataUrl;
    }

    convertedCount += 1;
    return relativeHref;
  };

  cloned.config.hero.imageUrl = await processEntry(
    cloned.config.hero.imageUrl,
    'hero',
    'portada',
    'portada'
  );

  for (let i = 0; i < cloned.config.portfolio.length; i += 1) {
    const photo = cloned.config.portfolio[i];
    photo.imageUrl = await processEntry(
      photo.imageUrl,
      'gallery',
      photo.title || `galeria-${i + 1}`,
      `galeria-${i + 1}`
    );
  }

  if (cloned.config.reelsSection?.enabled) {
    for (let i = 0; i < cloned.config.reelsSection.items.length; i += 1) {
      const reel = cloned.config.reelsSection.items[i];
      reel.posterUrl = await processEntry(
        reel.posterUrl,
        'gallery',
        `reel-${reel.title || i + 1}`,
        `reel-${i + 1}`
      );
    }
  }

  if (cloned.config.beforeAfterSection?.enabled) {
    cloned.config.beforeAfterSection.beforeImageUrl = await processEntry(
      cloned.config.beforeAfterSection.beforeImageUrl,
      'gallery',
      'comparador-antes',
      'antes'
    );
    cloned.config.beforeAfterSection.afterImageUrl = await processEntry(
      cloned.config.beforeAfterSection.afterImageUrl,
      'gallery',
      'comparador-despues',
      'despues'
    );
  }

  return {
    document: cloned,
    assets,
    lqipBySrc,
    convertedCount,
    preservedExternalCount,
    failedImages,
  };
}
