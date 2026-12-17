import {
  ROOT_DOMAIN,
  getGitHubEnvConfig,
  getGitHubHeaders,
  jsonResponse,
  type PagesEnv,
} from './_shared';

const PUBLIC_ROOT_URL = `https://${ROOT_DOMAIN}`;
const MAX_HTML_BYTES = 25_000_000;
const MAX_PUBLISH_ASSETS = 40;
const MAX_SINGLE_ASSET_BYTES = 4_000_000;
const MAX_TOTAL_ASSETS_BYTES = 25_000_000;
const SAFE_REPO_SEGMENT_REGEX = /^[A-Za-z0-9._-]{1,100}$/;
const SAFE_BRANCH_REGEX = /^[A-Za-z0-9._/-]{1,120}$/;
const SAFE_ASSET_PATH_REGEX = /^assets\/[a-z0-9][a-z0-9._-]{0,80}\.(webp|jpg|jpeg|png|svg)$/;
const BASE64_CHARSET_REGEX = /^[A-Za-z0-9+/=\r\n]+$/;

function encodeUtf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function decodeBase64ToBytes(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function computeGitBlobShaHex(bytes: Uint8Array): Promise<string> {
  const header = new TextEncoder().encode(`blob ${bytes.byteLength}\0`);
  const payload = new Uint8Array(header.byteLength + bytes.byteLength);
  payload.set(header, 0);
  payload.set(bytes, header.byteLength);
  const digest = await crypto.subtle.digest('SHA-1', payload);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function extractGitHubErrorMessage(rawText: string, status: number): string {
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

export async function onRequestPost(context: {
  request: Request;
  env: PagesEnv;
}): Promise<Response> {
  const originHeader = context.request.headers.get('Origin');
  if (originHeader) {
    const reqUrl = new URL(context.request.url);
    if (originHeader !== reqUrl.origin) {
      return jsonResponse({ ok: false, error: 'Origen no permitido para publicar.' }, 403);
    }
  }

  let body: { html?: unknown; assets?: unknown };
  try {
    body = (await context.request.json()) as { html?: unknown; assets?: unknown };
  } catch {
    return jsonResponse({ ok: false, error: 'Solicitud JSON inválida.' }, 400);
  }

  const html = typeof body?.html === 'string' ? body.html : '';
  if (!html.trim() || html.length > MAX_HTML_BYTES) {
    return jsonResponse(
      {
        ok: false,
        error: 'El contenido HTML exportado es inválido o excede el tamaño máximo permitido.',
      },
      400
    );
  }

  // Validate optional assets[] array
  const validatedAssets: Array<{ path: string; contentBase64: string; bytes: Uint8Array }> = [];
  if (body?.assets !== undefined) {
    if (!Array.isArray(body.assets)) {
      return jsonResponse(
        { ok: false, error: 'El listado de recursos multimedia tiene un formato inválido.' },
        400
      );
    }
    if (body.assets.length > MAX_PUBLISH_ASSETS) {
      return jsonResponse(
        {
          ok: false,
          error: `Se excedió el límite de ${MAX_PUBLISH_ASSETS} archivos multimedia por publicación.`,
        },
        400
      );
    }

    const seen = new Set<string>();
    let totalAssetBytes = 0;

    for (const rawItem of body.assets) {
      const item = rawItem as { path?: unknown; contentBase64?: unknown };
      const repoPath = typeof item?.path === 'string' ? item.path.trim() : '';
      if (
        !repoPath ||
        repoPath.includes('..') ||
        repoPath.startsWith('/') ||
        !SAFE_ASSET_PATH_REGEX.test(repoPath)
      ) {
        return jsonResponse(
          {
            ok: false,
            error: `Ruta de archivo no permitida: "${repoPath || '(vacía)'}". Solo se permiten imágenes dentro de assets/.`,
          },
          400
        );
      }

      const cleanedBase64 =
        typeof item?.contentBase64 === 'string' ? item.contentBase64.replace(/\s+/g, '') : '';
      if (!cleanedBase64 || !BASE64_CHARSET_REGEX.test(cleanedBase64)) {
        return jsonResponse(
          { ok: false, error: `El archivo "${repoPath}" no contiene datos Base64 válidos.` },
          400
        );
      }

      let bytes: Uint8Array;
      try {
        bytes = decodeBase64ToBytes(cleanedBase64);
      } catch {
        return jsonResponse(
          { ok: false, error: `No se pudo decodificar el archivo "${repoPath}".` },
          400
        );
      }

      if (bytes.byteLength === 0 || bytes.byteLength > MAX_SINGLE_ASSET_BYTES) {
        return jsonResponse(
          {
            ok: false,
            error: `El archivo "${repoPath}" está vacío o excede el límite individual permitido.`,
          },
          400
        );
      }

      totalAssetBytes += bytes.byteLength;
      if (totalAssetBytes > MAX_TOTAL_ASSETS_BYTES) {
        return jsonResponse(
          {
            ok: false,
            error: 'El peso total de las imágenes excede el máximo permitido para publicar.',
          },
          400
        );
      }

      if (!seen.has(repoPath)) {
        seen.add(repoPath);
        validatedAssets.push({ path: repoPath, contentBase64: cleanedBase64, bytes });
      }
    }
  }

  const cfg = getGitHubEnvConfig(context.env);
  if (!cfg.configured) {
    return jsonResponse(
      {
        ok: false,
        error: `Faltan configurar las variables de entorno del servidor: ${cfg.missingVars.join(', ')}.`,
        missingVars: cfg.missingVars,
      },
      503
    );
  }

  if (
    !SAFE_REPO_SEGMENT_REGEX.test(cfg.owner) ||
    !SAFE_REPO_SEGMENT_REGEX.test(cfg.repo) ||
    !SAFE_BRANCH_REGEX.test(cfg.branch) ||
    cfg.branch.includes('..')
  ) {
    return jsonResponse(
      {
        ok: false,
        error: 'Las variables GITHUB_OWNER, GITHUB_REPO o GITHUB_BRANCH tienen un formato inválido.',
      },
      400
    );
  }

  if (cfg.token.length >= 8 && html.includes(cfg.token)) {
    return jsonResponse(
      {
        ok: false,
        error: 'El HTML generado contiene credenciales sensibles y fue bloqueado por seguridad.',
      },
      400
    );
  }

  const headers = getGitHubHeaders(cfg.token);

  // 0. Upload optimized images inside assets/ (reusing unchanged files via Git blob SHA)
  let uploadedAssetsCount = 0;
  let reusedAssetsCount = 0;

  for (const asset of validatedAssets) {
    const encodedPath = asset.path
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');
    const assetBaseUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}`;
    let existingAssetSha: string | undefined;

    try {
      const getAssetRes = await fetch(`${assetBaseUrl}?ref=${encodeURIComponent(cfg.branch)}`, {
        method: 'GET',
        headers,
      });

      if (getAssetRes.ok) {
        const existingData = (await getAssetRes.json()) as { sha?: unknown };
        if (typeof existingData?.sha === 'string' && existingData.sha.trim()) {
          existingAssetSha = existingData.sha.trim();
        }
      } else if (getAssetRes.status !== 404) {
        const errText = await getAssetRes.text().catch(() => '');
        return jsonResponse(
          { ok: false, error: extractGitHubErrorMessage(errText, getAssetRes.status) },
          getAssetRes.status
        );
      }
    } catch {
      return jsonResponse(
        {
          ok: false,
          error: `No se pudo conectar con la API de GitHub al consultar ${asset.path}.`,
        },
        502
      );
    }

    if (existingAssetSha) {
      const localBlobSha = await computeGitBlobShaHex(asset.bytes);
      if (existingAssetSha.toLowerCase() === localBlobSha.toLowerCase()) {
        reusedAssetsCount += 1;
        continue;
      }
    }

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
      const putAssetRes = await fetch(assetBaseUrl, {
        method: 'PUT',
        headers,
        body: JSON.stringify(assetPutBody),
      });

      if (!putAssetRes.ok) {
        const rawErr = await putAssetRes.text().catch(() => '');
        return jsonResponse(
          { ok: false, error: extractGitHubErrorMessage(rawErr, putAssetRes.status) },
          putAssetRes.status
        );
      }
      uploadedAssetsCount += 1;
    } catch {
      return jsonResponse(
        { ok: false, error: `No se pudo conectar con la API de GitHub al subir ${asset.path}.` },
        502
      );
    }
  }

  const contentsBaseUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/index.html`;

  // 1. GET current index.html to retrieve sha if it already exists
  let existingSha: string | undefined;
  try {
    const getResponse = await fetch(`${contentsBaseUrl}?ref=${encodeURIComponent(cfg.branch)}`, {
      method: 'GET',
      headers,
    });

    if (getResponse.ok) {
      const existingData = (await getResponse.json()) as { sha?: unknown };
      if (typeof existingData?.sha === 'string' && existingData.sha.trim()) {
        existingSha = existingData.sha.trim();
      }
    } else if (getResponse.status !== 404) {
      const errText = await getResponse.text().catch(() => '');
      return jsonResponse(
        { ok: false, error: extractGitHubErrorMessage(errText, getResponse.status) },
        getResponse.status
      );
    }
  } catch {
    return jsonResponse(
      { ok: false, error: 'No se pudo conectar con la API de GitHub al consultar index.html.' },
      502
    );
  }

  // 2. PUT UTF-8 Base64 HTML to create or overwrite index.html
  const putBody: {
    message: string;
    content: string;
    branch: string;
    sha?: string;
  } = {
    message: `Publicar sitio en ${ROOT_DOMAIN} desde IMAG Studio`,
    content: encodeUtf8ToBase64(html),
    branch: cfg.branch,
  };
  if (existingSha) {
    putBody.sha = existingSha;
  }

  try {
    const putResponse = await fetch(contentsBaseUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify(putBody),
    });

    const rawText = await putResponse.text().catch(() => '');
    if (!putResponse.ok) {
      return jsonResponse(
        { ok: false, error: extractGitHubErrorMessage(rawText, putResponse.status) },
        putResponse.status
      );
    }

    let commitSha = '';
    let commitUrl = `https://github.com/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
    try {
      const parsed = JSON.parse(rawText) as { commit?: { sha?: string; html_url?: string } };
      if (typeof parsed?.commit?.sha === 'string') commitSha = parsed.commit.sha;
      if (typeof parsed?.commit?.html_url === 'string' && parsed.commit.html_url) {
        commitUrl = parsed.commit.html_url;
      }
    } catch {
      // Non-fatal
    }

    return jsonResponse({
      ok: true,
      url: PUBLIC_ROOT_URL,
      repo: `${cfg.owner}/${cfg.repo}`,
      branch: cfg.branch,
      path: 'index.html',
      commitSha,
      commitUrl,
      uploadedAssetsCount,
      reusedAssetsCount,
    });
  } catch {
    return jsonResponse(
      { ok: false, error: 'No se pudo conectar con la API de GitHub al guardar index.html.' },
      502
    );
  }
}
