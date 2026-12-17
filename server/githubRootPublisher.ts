export const PUBLIC_ROOT_DOMAIN = 'imag.com.mx' as const;
export const PUBLIC_ROOT_URL = `https://${PUBLIC_ROOT_DOMAIN}` as const;
export const ROOT_HTML_REPO_PATH = 'index.html' as const;
export const MAX_ROOT_HTML_BYTES = 25_000_000;
export const MAX_PUBLISH_ASSETS = 40;
export const MAX_SINGLE_ASSET_BYTES = 4_000_000;
export const MAX_TOTAL_ASSETS_BYTES = 25_000_000;

const SAFE_REPO_SEGMENT_REGEX = /^[A-Za-z0-9._-]{1,100}$/;
const SAFE_BRANCH_REGEX = /^[A-Za-z0-9._/-]{1,120}$/;
const SAFE_ASSET_PATH_REGEX = /^assets\/[a-z0-9][a-z0-9._-]{0,80}\.(webp|jpg|jpeg|png|svg)$/;
const BASE64_CHARSET_REGEX = /^[A-Za-z0-9+/=\r\n]+$/;

export interface GitHubRootEnv {
  GITHUB_TOKEN?: string;
  GITHUB_OWNER?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
}

export interface GitHubRootConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  configured: boolean;
  missingVars: string[];
}

export interface PublishAssetInput {
  path: string;
  contentBase64: string;
}

export interface PublishRootHtmlSuccess {
  ok: true;
  status: number;
  url: string;
  repo: string;
  branch: string;
  path: string;
  commitSha: string;
  commitUrl: string;
  uploadedAssetsCount: number;
  reusedAssetsCount: number;
}

export interface PublishRootHtmlFailure {
  ok: false;
  status: number;
  error: string;
  missingVars?: string[];
}

export type PublishRootHtmlResult = PublishRootHtmlSuccess | PublishRootHtmlFailure;

export function isValidAssetRepoPath(repoPath: string): boolean {
  if (typeof repoPath !== 'string') return false;
  if (repoPath.includes('..') || repoPath.startsWith('/')) return false;
  return SAFE_ASSET_PATH_REGEX.test(repoPath);
}

/**
 * Encodes any UTF-8 string (preserving accents, ñ, punctuation, and multi-byte chars)
 * to standard Base64 without stack overflows on multi-megabyte HTML payloads.
 * Works identically in Node.js and Cloudflare Workers.
 */
export function encodeUtf8ToBase64(input: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(input, 'utf-8').toString('base64');
  }
  const bytes = new TextEncoder().encode(input);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function decodeBase64ToBytes(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(cleaned, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(cleaned);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Computes the exact Git blob SHA-1 ("blob <len>\0<bytes>") matching GitHub Contents API `sha`.
 */
export async function computeGitBlobShaHex(bytes: Uint8Array): Promise<string> {
  const header = new TextEncoder().encode(`blob ${bytes.byteLength}\0`);
  const payload = new Uint8Array(header.byteLength + bytes.byteLength);
  payload.set(header, 0);
  payload.set(bytes, header.byteLength);
  const digest = await globalThis.crypto.subtle.digest('SHA-1', payload);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getGitHubRootConfig(env: GitHubRootEnv): GitHubRootConfig {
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

export function buildRepoContentsUrl(
  owner: string,
  repo: string,
  repoPath: string,
  branch?: string
): string {
  const encodedPath = repoPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;
  return branch ? `${base}?ref=${encodeURIComponent(branch)}` : base;
}

export function buildRootIndexContentsUrl(
  owner: string,
  repo: string,
  branch?: string
): string {
  return buildRepoContentsUrl(owner, repo, ROOT_HTML_REPO_PATH, branch);
}

export function extractGitHubApiErrorMessage(rawText: string, status: number): string {
  const trimmed = rawText.trim();
  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed) as {
        message?: unknown;
        errors?: Array<{ message?: unknown; code?: unknown; field?: unknown }>;
      };
      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        const extra = Array.isArray(parsed.errors)
          ? parsed.errors
              .map((err) =>
                typeof err?.message === 'string' && err.message.trim()
                  ? err.message.trim()
                  : typeof err?.code === 'string'
                    ? `${err.field ? `${err.field}: ` : ''}${err.code}`
                    : ''
              )
              .filter(Boolean)
              .join('; ')
          : '';
        return extra ? `${parsed.message.trim()} (${extra})` : parsed.message.trim();
      }
    } catch {
      return trimmed.slice(0, 300);
    }
  }
  return `GitHub API respondió con error HTTP ${status}.`;
}

function getGitHubHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'IMAG-Studio-Publisher',
    'Content-Type': 'application/json',
  };
}

interface ValidatedAsset {
  path: string;
  contentBase64: string;
  bytes: Uint8Array;
}

function validateAssets(
  rawAssets?: PublishAssetInput[]
): { ok: true; assets: ValidatedAsset[] } | { ok: false; error: string } {
  if (!rawAssets || rawAssets.length === 0) {
    return { ok: true, assets: [] };
  }
  if (!Array.isArray(rawAssets)) {
    return { ok: false, error: 'El listado de recursos multimedia tiene un formato inválido.' };
  }
  if (rawAssets.length > MAX_PUBLISH_ASSETS) {
    return {
      ok: false,
      error: `Se excedió el límite de ${MAX_PUBLISH_ASSETS} archivos multimedia por publicación.`,
    };
  }

  const deduped = new Map<string, ValidatedAsset>();
  let totalBytes = 0;

  for (const item of rawAssets) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Uno de los archivos multimedia enviados es inválido.' };
    }
    const repoPath = typeof item.path === 'string' ? item.path.trim() : '';
    if (!isValidAssetRepoPath(repoPath)) {
      return {
        ok: false,
        error: `Ruta de archivo no permitida: "${repoPath || '(vacía)'}". Solo se permiten imágenes dentro de assets/.`,
      };
    }
    const cleanedBase64 =
      typeof item.contentBase64 === 'string' ? item.contentBase64.replace(/\s+/g, '') : '';
    if (!cleanedBase64 || !BASE64_CHARSET_REGEX.test(cleanedBase64)) {
      return {
        ok: false,
        error: `El archivo "${repoPath}" no contiene datos Base64 válidos.`,
      };
    }

    let bytes: Uint8Array;
    try {
      bytes = decodeBase64ToBytes(cleanedBase64);
    } catch {
      return {
        ok: false,
        error: `No se pudo decodificar el archivo "${repoPath}".`,
      };
    }

    if (bytes.byteLength === 0 || bytes.byteLength > MAX_SINGLE_ASSET_BYTES) {
      return {
        ok: false,
        error: `El archivo "${repoPath}" está vacío o excede el límite individual permitido.`,
      };
    }

    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_TOTAL_ASSETS_BYTES) {
      return {
        ok: false,
        error: 'El peso total de las imágenes excede el máximo permitido para publicar.',
      };
    }

    deduped.set(repoPath, {
      path: repoPath,
      contentBase64: cleanedBase64,
      bytes,
    });
  }

  return { ok: true, assets: Array.from(deduped.values()) };
}

export async function publishRootIndexHtmlToGitHub(params: {
  html: string;
  assets?: PublishAssetInput[];
  env: GitHubRootEnv;
  fetchImpl?: typeof fetch;
}): Promise<PublishRootHtmlResult> {
  const fetchFn = params.fetchImpl ?? fetch;
  const html = typeof params.html === 'string' ? params.html : '';

  if (!html.trim() || html.length > MAX_ROOT_HTML_BYTES) {
    return {
      ok: false,
      status: 400,
      error: 'El contenido HTML exportado es inválido o excede el tamaño máximo permitido.',
    };
  }

  const assetsCheck = validateAssets(params.assets);
  if (!assetsCheck.ok) {
    return {
      ok: false,
      status: 400,
      error: assetsCheck.error,
    };
  }

  const cfg = getGitHubRootConfig(params.env);
  if (!cfg.configured) {
    return {
      ok: false,
      status: 503,
      error: `Faltan configurar las variables de entorno del servidor: ${cfg.missingVars.join(', ')}.`,
      missingVars: cfg.missingVars,
    };
  }

  if (
    !SAFE_REPO_SEGMENT_REGEX.test(cfg.owner) ||
    !SAFE_REPO_SEGMENT_REGEX.test(cfg.repo) ||
    !SAFE_BRANCH_REGEX.test(cfg.branch) ||
    cfg.branch.includes('..')
  ) {
    return {
      ok: false,
      status: 400,
      error: 'Las variables GITHUB_OWNER, GITHUB_REPO o GITHUB_BRANCH tienen un formato inválido.',
    };
  }

  // Defense-in-depth: never allow GITHUB_TOKEN to be committed inside published HTML
  if (cfg.token.length >= 8 && html.includes(cfg.token)) {
    return {
      ok: false,
      status: 400,
      error: 'El HTML generado contiene credenciales sensibles y fue bloqueado por seguridad.',
    };
  }

  const headers = getGitHubHeaders(cfg.token);

  // Step 0: Upload optimized image assets inside assets/ (reusing unchanged files via Git blob SHA)
  let uploadedAssetsCount = 0;
  let reusedAssetsCount = 0;

  for (const asset of assetsCheck.assets) {
    const assetGetUrl = buildRepoContentsUrl(cfg.owner, cfg.repo, asset.path, cfg.branch);
    let existingAssetSha: string | undefined;

    try {
      const getAssetRes = await fetchFn(assetGetUrl, {
        method: 'GET',
        headers,
      });

      if (getAssetRes.ok) {
        const existingAssetData = (await getAssetRes.json()) as { sha?: unknown };
        if (typeof existingAssetData?.sha === 'string' && existingAssetData.sha.trim()) {
          existingAssetSha = existingAssetData.sha.trim();
        }
      } else if (getAssetRes.status !== 404) {
        const errorBody = await getAssetRes.text().catch(() => '');
        return {
          ok: false,
          status: getAssetRes.status,
          error: extractGitHubApiErrorMessage(errorBody, getAssetRes.status),
        };
      }
    } catch {
      return {
        ok: false,
        status: 502,
        error: `No se pudo conectar con la API de GitHub al consultar ${asset.path}.`,
      };
    }

    if (existingAssetSha) {
      const localBlobSha = await computeGitBlobShaHex(asset.bytes);
      if (existingAssetSha.toLowerCase() === localBlobSha.toLowerCase()) {
        reusedAssetsCount += 1;
        continue;
      }
    }

    const assetPutUrl = buildRepoContentsUrl(cfg.owner, cfg.repo, asset.path);
    const assetPutBody: {
      message: string;
      content: string;
      branch: string;
      sha?: string;
    } = {
      message: `Optimizar imagen ${asset.path} desde IMAG Studio`,
      content: asset.contentBase64,
      branch: cfg.branch,
    };

    if (existingAssetSha) {
      assetPutBody.sha = existingAssetSha;
    }

    try {
      const putAssetRes = await fetchFn(assetPutUrl, {
        method: 'PUT',
        headers,
        body: JSON.stringify(assetPutBody),
      });

      if (!putAssetRes.ok) {
        const rawErr = await putAssetRes.text().catch(() => '');
        return {
          ok: false,
          status: putAssetRes.status,
          error: extractGitHubApiErrorMessage(rawErr, putAssetRes.status),
        };
      }
      uploadedAssetsCount += 1;
    } catch {
      return {
        ok: false,
        status: 502,
        error: `No se pudo conectar con la API de GitHub al subir ${asset.path}.`,
      };
    }
  }

  // Step 1: GET current index.html on GITHUB_BRANCH to retrieve sha if it exists
  const getUrl = buildRootIndexContentsUrl(cfg.owner, cfg.repo, cfg.branch);
  let existingSha: string | undefined;

  try {
    const getResponse = await fetchFn(getUrl, {
      method: 'GET',
      headers,
    });

    if (getResponse.ok) {
      const existingData = (await getResponse.json()) as { sha?: unknown };
      if (typeof existingData?.sha === 'string' && existingData.sha.trim()) {
        existingSha = existingData.sha.trim();
      }
    } else if (getResponse.status !== 404) {
      const errorBody = await getResponse.text().catch(() => '');
      return {
        ok: false,
        status: getResponse.status,
        error: extractGitHubApiErrorMessage(errorBody, getResponse.status),
      };
    }
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'No se pudo conectar con la API de GitHub al consultar index.html.',
    };
  }

  // Step 2: PUT index.html encoded in UTF-8 Base64 to create or overwrite
  const putUrl = buildRootIndexContentsUrl(cfg.owner, cfg.repo);
  const putBody: {
    message: string;
    content: string;
    branch: string;
    sha?: string;
  } = {
    message: `Publicar sitio en ${PUBLIC_ROOT_DOMAIN} desde IMAG Studio`,
    content: encodeUtf8ToBase64(html),
    branch: cfg.branch,
  };

  if (existingSha) {
    putBody.sha = existingSha;
  }

  try {
    const putResponse = await fetchFn(putUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify(putBody),
    });

    const rawResponseText = await putResponse.text().catch(() => '');
    if (!putResponse.ok) {
      return {
        ok: false,
        status: putResponse.status,
        error: extractGitHubApiErrorMessage(rawResponseText, putResponse.status),
      };
    }

    let commitSha = '';
    let commitUrl = `https://github.com/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
    try {
      const parsed = JSON.parse(rawResponseText) as {
        commit?: { sha?: string; html_url?: string };
      };
      if (typeof parsed?.commit?.sha === 'string') {
        commitSha = parsed.commit.sha;
      }
      if (typeof parsed?.commit?.html_url === 'string' && parsed.commit.html_url) {
        commitUrl = parsed.commit.html_url;
      }
    } catch {
      // Non-fatal metadata parsing
    }

    return {
      ok: true,
      status: 200,
      url: PUBLIC_ROOT_URL,
      repo: `${cfg.owner}/${cfg.repo}`,
      branch: cfg.branch,
      path: ROOT_HTML_REPO_PATH,
      commitSha,
      commitUrl,
      uploadedAssetsCount,
      reusedAssetsCount,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'No se pudo conectar con la API de GitHub al guardar index.html.',
    };
  }
}
