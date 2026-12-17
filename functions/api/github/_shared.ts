// Shared Cloudflare Pages Functions helpers for IMAG GitHub Subdomain Sync
// Runs natively on Cloudflare Workers runtime (zero Node.js built-ins).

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
export const SAFE_ASSET_FILENAME_REGEX = /^img-\d{2,3}\.(jpg|jpeg|png|webp)$/;
export const BASE64_CONTENT_REGEX = /^[A-Za-z0-9+/=]+$/;

export interface PagesEnv {
  GITHUB_TOKEN?: string;
  GITHUB_OWNER?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
}

export interface PublishedSiteRecord {
  subdomain: string;
  fullDomain: string;
  url: string;
  title: string;
  templateName: string;
  updatedAt: string;
}

export interface GitHubEnvConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  configured: boolean;
  missingVars: string[];
}

export function getGitHubEnvConfig(env: PagesEnv): GitHubEnvConfig {
  const token = (env.GITHUB_TOKEN || '').trim();
  const owner = (env.GITHUB_OWNER || '').trim();
  const repo = (env.GITHUB_REPO || '').trim();
  const branch = (env.GITHUB_BRANCH || 'main').trim() || 'main';

  const missingVars: string[] = [];
  if (!token) missingVars.push('GITHUB_TOKEN');
  if (!owner) missingVars.push('GITHUB_OWNER');
  if (!repo) missingVars.push('GITHUB_REPO');

  return {
    token,
    owner,
    repo,
    branch,
    configured: missingVars.length === 0,
    missingVars,
  };
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function validateSubdomainLabel(rawInput: string): {
  valid: boolean;
  normalized: string;
  fullDomain: string;
  liveUrl: string;
  repoPath: string;
  error?: string;
} {
  const trimmed = rawInput.trim();
  let cleaned = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  cleaned = cleaned.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (cleaned.endsWith(`.${ROOT_DOMAIN}`)) {
    cleaned = cleaned.slice(0, -`.${ROOT_DOMAIN}`.length);
  }

  const normalized = cleaned
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');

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

  const withoutProtocol = trimmed
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
  const withoutRoot = withoutProtocol.endsWith(`.${ROOT_DOMAIN}`)
    ? withoutProtocol.slice(0, -`.${ROOT_DOMAIN}`.length)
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

export function buildGitHubRepoApiUrl(owner: string, repo: string, apiPath: string): string {
  const cleanOwner = encodeURIComponent(owner);
  const cleanRepo = encodeURIComponent(repo);
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  return `https://api.github.com/repos/${cleanOwner}/${cleanRepo}${normalizedPath}`;
}

export function getGitHubHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'IMAG-Studio-Publisher',
    'Content-Type': 'application/json',
  };
}

export async function githubJsonRequest<T>(
  url: string,
  token: string,
  method: 'GET' | 'POST' | 'PATCH',
  body?: unknown
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: getGitHubHeaders(token),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const errorJson = (await response.json()) as { message?: string };
      if (errorJson?.message) {
        detail = `${detail} — ${errorJson.message}`;
      }
    } catch {
      // Ignore parse failure
    }
    throw new Error(detail);
  }

  return (await response.json()) as T;
}

function decodeBase64Utf8(base64: string): string {
  const binary = atob(base64.replace(/\n/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export async function fetchPublishedRegistry(cfg: GitHubEnvConfig): Promise<PublishedSiteRecord[]> {
  const url = buildGitHubRepoApiUrl(
    cfg.owner,
    cfg.repo,
    `/contents/public/sites/registry.json?ref=${encodeURIComponent(cfg.branch)}`
  );

  const response = await fetch(url, {
    method: 'GET',
    headers: getGitHubHeaders(cfg.token),
  });

  if (response.status === 404) {
    return [];
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`GitHub devolvió HTTP ${response.status}: ${errText.slice(0, 180)}`);
  }

  const payload = (await response.json()) as { content?: string; encoding?: string };
  if (!payload.content) return [];

  try {
    const decoded =
      payload.encoding === 'base64' ? decodeBase64Utf8(payload.content) : payload.content;
    const parsed = JSON.parse(decoded);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PublishedSiteRecord =>
        Boolean(item) &&
        typeof item.subdomain === 'string' &&
        typeof item.fullDomain === 'string' &&
        typeof item.url === 'string'
    );
  } catch {
    return [];
  }
}

export function buildCloudflareMiddlewareCode(): string {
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
