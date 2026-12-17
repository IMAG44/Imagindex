// Cloudflare Pages Functions Middleware — IMAG Multi-Subdomain Router
// Raíz (imag.com.mx): sirve el creador visual IMAG Studio.
// Subdominios (*.imag.com.mx): sirve automáticamente /sites/<subdominio>/index.html.

interface Env {
  ASSETS: {
    fetch: (request: Request | string) => Promise<Response>;
  };
}

const SUBDOMAIN_PATTERN = /^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\.imag\.com\.mx$/i;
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

  if (host === 'imag.com.mx' || host === 'www.imag.com.mx') {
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

  const targetUrl = new URL(`/sites/${subdomain}/index.html`, url.origin);
  const assetResponse = await context.env.ASSETS.fetch(targetUrl.toString());

  if (assetResponse.ok) {
    const headers = new Headers(assetResponse.headers);
    headers.set('X-IMAG-Subdomain', `${subdomain}.imag.com.mx`);
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      headers,
    });
  }

  return new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Sitio no encontrado | IMAG</title></head><body style="background:#0A0A0A;color:#F5F5F0;font-family:Georgia,serif;display:grid;place-items:center;min-height:100vh;text-align:center;margin:0"><div><p style="letter-spacing:0.25em;color:#C8A97E;font-size:12px">IMAG · imag.com.mx</p><h1 style="font-weight:400">El subdominio ${subdomain}.imag.com.mx aún no está publicado.</h1></div></body></html>`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}
