export const ROOT_DOMAIN = 'imag.com.mx' as const;

export const RESERVED_SUBDOMAINS = new Set([
  'www',
  'api',
  'admin',
  'root',
  'mail',
  'smtp',
  'imap',
  'ftp',
  'ns1',
  'ns2',
  'cdn',
  'assets',
  'localhost',
]);

const DNS_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export interface SubdomainValidationResult {
  valid: boolean;
  normalized: string;
  fullDomain: string;
  liveUrl: string;
  repoPath: string;
  error?: string;
}

export interface PublishedSiteRecord {
  subdomain: string;
  fullDomain: string;
  url: string;
  title: string;
  templateName: string;
  updatedAt: string;
}

/**
 * Normalizes a user-typed subdomain into a clean DNS label under imag.com.mx.
 * Strips accidental ".imag.com.mx" suffixes, accents, spaces, and uppercase letters.
 */
export function normalizeSubdomain(rawInput: string): string {
  let cleaned = rawInput
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  // Strip protocol or root domain if user pasted full URL like "https://1.imag.com.mx/"
  cleaned = cleaned.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (cleaned.endsWith(`.${ROOT_DOMAIN}`)) {
    cleaned = cleaned.slice(0, -(`.${ROOT_DOMAIN}`.length));
  }

  return cleaned
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Validates that a subdomain is a safe, non-reserved DNS label for *.imag.com.mx.
 */
export function validateSubdomain(rawInput: string): SubdomainValidationResult {
  const trimmed = rawInput.trim();
  const normalized = normalizeSubdomain(rawInput);

  if (!trimmed || !normalized) {
    return {
      valid: false,
      normalized: '',
      fullDomain: ROOT_DOMAIN,
      liveUrl: `https://${ROOT_DOMAIN}`,
      repoPath: '',
      error: 'Escribe un subdominio (ejemplo: 1, boda-sofia o xv-isabella).',
    };
  }

  // Detect dangerous characters in raw input such as path traversal or extra dots before stripping
  const withoutProtocol = trimmed
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
  const withoutRoot = withoutProtocol.endsWith(`.${ROOT_DOMAIN}`)
    ? withoutProtocol.slice(0, -(`.${ROOT_DOMAIN}`.length))
    : withoutProtocol;

  if (withoutRoot.includes('..') || withoutRoot.includes('/') || withoutRoot.includes('\\')) {
    return {
      valid: false,
      normalized,
      fullDomain: `${normalized}.${ROOT_DOMAIN}`,
      liveUrl: `https://${normalized}.${ROOT_DOMAIN}`,
      repoPath: '',
      error: 'El subdominio solo puede contener letras, números y guiones.',
    };
  }

  if (normalized.length > 63 || !DNS_LABEL_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      fullDomain: `${normalized}.${ROOT_DOMAIN}`,
      liveUrl: `https://${normalized}.${ROOT_DOMAIN}`,
      repoPath: '',
      error: 'Usa entre 1 y 63 caracteres: letras minúsculas, números y guiones medios.',
    };
  }

  if (RESERVED_SUBDOMAINS.has(normalized)) {
    return {
      valid: false,
      normalized,
      fullDomain: `${normalized}.${ROOT_DOMAIN}`,
      liveUrl: `https://${normalized}.${ROOT_DOMAIN}`,
      repoPath: '',
      error: `El subdominio "${normalized}" está reservado. Elige otro identificador.`,
    };
  }

  const fullDomain = `${normalized}.${ROOT_DOMAIN}`;
  return {
    valid: true,
    normalized,
    fullDomain,
    liveUrl: `https://${fullDomain}`,
    repoPath: `public/sites/${normalized}/index.html`,
  };
}

export function buildSubdomainUrl(subdomain: string): string {
  const result = validateSubdomain(subdomain);
  return result.valid ? result.liveUrl : `https://${ROOT_DOMAIN}`;
}

/**
 * Ensures external href URLs only allow http:, https:, mailto:, tel:, or local anchors.
 */
export function sanitizeSafeHref(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    ) {
      return trimmed;
    }
  } catch {
    return '#';
  }
  return '#';
}

/**
 * Generates the Cloudflare Pages Functions middleware (`functions/_middleware.ts`)
 * that keeps IMAG Studio at imag.com.mx and routes any `<subdominio>.imag.com.mx`
 * automatically to `/sites/<subdominio>/index.html`.
 */
export function buildCloudflareMiddlewareSource(): string {
  return `// Cloudflare Pages Functions Middleware — IMAG Multi-Subdomain Router
// Raíz (${ROOT_DOMAIN}): sirve el creador visual IMAG Studio.
// Subdominios (*.${ROOT_DOMAIN}): sirve automáticamente /sites/<subdominio>/index.html.

interface Env {
  ASSETS: {
    fetch: (request: Request | string) => Promise<Response>;
  };
}

const SUBDOMAIN_PATTERN = /^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\\.imag\\.com\\.mx$/i;
const RESERVED = new Set(['www', 'api', 'admin', 'mail', 'ftp', 'cdn']);

export async function onRequest(context: {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
}): Promise<Response> {
  const url = new URL(context.request.url);
  const host = url.hostname.toLowerCase();

  if (url.pathname.startsWith('/api/')) {
    return context.next();
  }

  if (host === '${ROOT_DOMAIN}' || host === 'www.${ROOT_DOMAIN}') {
    return context.next();
  }

  const match = host.match(SUBDOMAIN_PATTERN);
  if (!match) {
    return context.next();
  }

  const subdomain = match[1].toLowerCase();
  if (RESERVED.has(subdomain)) {
    return context.next();
  }

  // Let shared static assets resolve normally (images, icons, fonts)
  if (
    url.pathname.startsWith('/src/assets/') ||
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/sites/')
  ) {
    return context.next();
  }

  const targetUrl = new URL(\`/sites/\${subdomain}/index.html\`, url.origin);
  const assetResponse = await context.env.ASSETS.fetch(targetUrl.toString());

  if (assetResponse.ok) {
    const headers = new Headers(assetResponse.headers);
    headers.set('X-IMAG-Subdomain', \`\${subdomain}.${ROOT_DOMAIN}\`);
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      headers,
    });
  }

  return new Response(
    \`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Sitio no encontrado | IMAG</title></head><body style="background:#0A0A0A;color:#F5F5F0;font-family:Georgia,serif;display:grid;place-items:center;min-height:100vh;text-align:center;margin:0"><div><p style="letter-spacing:0.25em;color:#C8A97E;font-size:12px">IMAG · ${ROOT_DOMAIN}</p><h1 style="font-weight:400">El subdominio \${subdomain}.${ROOT_DOMAIN} aún no está publicado.</h1></div></body></html>\`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}
`;
}

export interface ExtractedImageAsset {
  filename: string;
  publicPath: string;
  base64: string;
}

export interface ExtractedDocumentResult<T> {
  cleanedDocument: T;
  assets: ExtractedImageAsset[];
}

const DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i;

/**
 * Extracts embedded base64 `data:image/*` URLs from a site document into deduplicated
 * static asset files under `/sites/<subdomain>/assets/img-XX.<ext>`, keeping `index.html`
 * and `site.json` lightweight for fast GitHub sync and Cloudflare Pages delivery.
 */
export function extractEmbeddedImagesForSubdomain<
  T extends {
    config: {
      hero: { imageUrl: string };
      portfolio: Array<{ imageUrl: string }>;
    };
  },
>(subdomain: string, doc: T): ExtractedDocumentResult<T> {
  const validation = validateSubdomain(subdomain);
  const safeSub = validation.valid ? validation.normalized : 'site';
  const cleanedDocument = structuredClone(doc);
  const seen = new Map<string, string>();
  const assets: ExtractedImageAsset[] = [];

  const registerIfDataImage = (url: string): string => {
    const trimmed = url.trim();
    const match = trimmed.match(DATA_IMAGE_REGEX);
    if (!match) return url;

    const existingPublicPath = seen.get(trimmed);
    if (existingPublicPath) return existingPublicPath;

    const rawExt = match[1].toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const index = String(assets.length + 1).padStart(2, '0');
    const filename = `img-${index}.${ext}`;
    const publicPath = `/sites/${safeSub}/assets/${filename}`;
    const base64 = match[2].replace(/\s+/g, '');

    seen.set(trimmed, publicPath);
    assets.push({ filename, publicPath, base64 });
    return publicPath;
  };

  cleanedDocument.config.hero.imageUrl = registerIfDataImage(
    cleanedDocument.config.hero.imageUrl
  );
  for (const item of cleanedDocument.config.portfolio) {
    item.imageUrl = registerIfDataImage(item.imageUrl);
  }

  return { cleanedDocument, assets };
}

