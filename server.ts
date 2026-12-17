import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import {
  PUBLIC_ROOT_DOMAIN,
  PUBLIC_ROOT_URL,
  getGitHubRootConfig,
  publishRootIndexHtmlToGitHub,
} from './server/githubRootPublisher.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT']) || 3000;
const IS_PRODUCTION = process.env['NODE_ENV'] === 'production';

function isAllowedOrigin(req: Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader) return true;

  let originUrl: URL;
  try {
    originUrl = new URL(originHeader);
  } catch {
    return false;
  }

  if (
    originUrl.origin === `http://localhost:${PORT}` ||
    originUrl.origin === `http://127.0.0.1:${PORT}`
  ) {
    return true;
  }

  const appUrl = (process.env['APP_URL'] || '').trim();
  if (appUrl) {
    try {
      if (originUrl.origin === new URL(appUrl).origin) {
        return true;
      }
    } catch {
      // Ignore invalid APP_URL
    }
  }

  const forwardedHost =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '') ||
    (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');

  if (forwardedHost && originUrl.host === forwardedHost) {
    return true;
  }

  return false;
}

async function startServer() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '30mb' }));

  // ---------------------------------------------------------------------------
  // 1. Direct GitHub Root Publisher (https://imag.com.mx -> index.html)
  //    Uses ONLY GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH
  // ---------------------------------------------------------------------------
  app.get('/api/github/status', (_req: Request, res: Response) => {
    const cfg = getGitHubRootConfig(process.env);
    res.json({
      configured: cfg.configured,
      owner: cfg.owner,
      repo: cfg.repo,
      branch: cfg.branch,
      rootDomain: PUBLIC_ROOT_DOMAIN,
      liveUrl: PUBLIC_ROOT_URL,
      missingVars: cfg.missingVars,
    });
  });

  app.post('/api/github/publish', async (req: Request, res: Response) => {
    if (!isAllowedOrigin(req)) {
      res.status(403).json({ ok: false, error: 'Origen no permitido para publicar.' });
      return;
    }

    const body = req.body as { html?: unknown; assets?: unknown };
    const html = typeof body?.html === 'string' ? body.html : '';
    const assets = Array.isArray(body?.assets)
      ? (body.assets as Array<{ path: string; contentBase64: string }>)
      : undefined;

    const result = await publishRootIndexHtmlToGitHub({
      html,
      assets,
      env: process.env,
    });

    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        error: result.error,
        ...(result.missingVars ? { missingVars: result.missingVars } : {}),
      });
      return;
    }

    res.json({
      ok: true,
      url: result.url,
      repo: result.repo,
      branch: result.branch,
      path: result.path,
      commitSha: result.commitSha,
      commitUrl: result.commitUrl,
      uploadedAssetsCount: result.uploadedAssetsCount,
      reusedAssetsCount: result.reusedAssetsCount,
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Default Template Persistence (writes public/default-template.json in dev)
  // ---------------------------------------------------------------------------
  const DEFAULT_TEMPLATE_FILE = path.resolve(__dirname, 'public', 'default-template.json');
  const MAX_DEFAULT_TEMPLATE_BYTES = 20_000_000;

  app.post('/api/default-template', (req: Request, res: Response) => {
    if (!isAllowedOrigin(req)) {
      res.status(403).json({ error: 'Origen no permitido.' });
      return;
    }

    const body = req.body as { document?: Record<string, unknown>; savedAt?: unknown };
    const doc = body?.document;
    if (
      !doc ||
      typeof doc !== 'object' ||
      typeof doc['templateId'] !== 'string' ||
      typeof doc['templateName'] !== 'string' ||
      !doc['config'] ||
      !doc['theme'] ||
      !doc['sections']
    ) {
      res.status(400).json({ error: 'Plantilla predeterminada inválida.' });
      return;
    }

    const record = {
      document: doc,
      savedAt: typeof body?.savedAt === 'string' ? body.savedAt : new Date().toISOString(),
    };
    const serialized = JSON.stringify(record, null, 2);
    if (serialized.length > MAX_DEFAULT_TEMPLATE_BYTES) {
      res.status(400).json({ error: 'La plantilla excede el tamaño máximo permitido.' });
      return;
    }

    try {
      fs.mkdirSync(path.dirname(DEFAULT_TEMPLATE_FILE), { recursive: true });
      fs.writeFileSync(DEFAULT_TEMPLATE_FILE, serialized, 'utf-8');
      res.json({ ok: true, persistedToDisk: true, savedAt: record.savedAt });
    } catch {
      res.json({ ok: true, persistedToDisk: false, savedAt: record.savedAt });
    }
  });

  app.delete('/api/default-template', (req: Request, res: Response) => {
    if (!isAllowedOrigin(req)) {
      res.status(403).json({ error: 'Origen no permitido.' });
      return;
    }

    try {
      if (fs.existsSync(DEFAULT_TEMPLATE_FILE)) {
        fs.unlinkSync(DEFAULT_TEMPLATE_FILE);
      }
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });

  // Ensure API body-parser errors always return JSON
  app.use(
    (
      err: { status?: number; type?: string; message?: string },
      req: Request,
      res: Response,
      next: express.NextFunction
    ) => {
      if (!req.path.startsWith('/api/')) {
        next(err);
        return;
      }
      if (err?.type === 'entity.too.large' || err?.status === 413) {
        res.status(413).json({
          ok: false,
          error:
            'El paquete de fotografías excede el tamaño máximo del servidor. Reduce el peso o la cantidad de fotos subidas.',
        });
        return;
      }
      res.status(err?.status || 400).json({
        ok: false,
        error: 'La solicitud enviada al servidor de publicación no tiene un formato válido.',
      });
    }
  );

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IMAG Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
