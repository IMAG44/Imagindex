import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PUBLIC_ROOT_URL,
  computeGitBlobShaHex,
  encodeUtf8ToBase64,
  extractGitHubApiErrorMessage,
  getGitHubRootConfig,
  isValidAssetRepoPath,
  publishRootIndexHtmlToGitHub,
} from './githubRootPublisher.ts';

test('encodeUtf8ToBase64 preserves Spanish accents, ñ, and punctuation accurately', () => {
  const sampleHtml =
    '<!doctype html><html lang="es"><body><h1>XV Años — Sofía &amp; Peña • Jalisco, México ¡Hola! ¿Cuándo?</h1></body></html>';
  const encoded = encodeUtf8ToBase64(sampleHtml);
  const decoded = Buffer.from(encoded, 'base64').toString('utf-8');
  assert.equal(decoded, sampleHtml);
});

test('getGitHubRootConfig reads only GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH', () => {
  const missing = getGitHubRootConfig({});
  assert.equal(missing.configured, false);
  assert.deepEqual(missing.missingVars, ['GITHUB_TOKEN', 'GITHUB_OWNER', 'GITHUB_REPO']);
  assert.equal(missing.branch, 'main');

  const ready = getGitHubRootConfig({
    GITHUB_TOKEN: 'ghp_example_token_value',
    GITHUB_OWNER: 'imag-studio',
    GITHUB_REPO: 'imag-web',
    GITHUB_BRANCH: 'production',
  });
  assert.equal(ready.configured, true);
  assert.deepEqual(ready.missingVars, []);
  assert.equal(ready.branch, 'production');
});

test('publishRootIndexHtmlToGitHub fetches existing sha via GET and overwrites index.html via PUT', async () => {
  const calls: Array<{ url: string; method: string; body?: string; auth?: string }> = [];
  const sampleHtml = '<!doctype html><html lang="es"><title>IMAG — XV Años Sofía</title></html>';

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method || 'GET';
    const headers = (init?.headers || {}) as Record<string, string>;
    calls.push({
      url,
      method,
      body: typeof init?.body === 'string' ? init.body : undefined,
      auth: headers['Authorization'],
    });

    if (method === 'GET') {
      return new Response(JSON.stringify({ sha: 'existing-sha-12345' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        commit: {
          sha: 'new-commit-999',
          html_url: 'https://github.com/imag-studio/imag-web/commit/new-commit-999',
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const result = await publishRootIndexHtmlToGitHub({
    html: sampleHtml,
    env: {
      GITHUB_TOKEN: 'secret-token-xyz',
      GITHUB_OWNER: 'imag-studio',
      GITHUB_REPO: 'imag-web',
      GITHUB_BRANCH: 'main',
    },
    fetchImpl: mockFetch,
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.url, PUBLIC_ROOT_URL);
    assert.equal(result.path, 'index.html');
    assert.equal(result.branch, 'main');
    assert.equal(result.commitSha, 'new-commit-999');
    assert.equal(result.uploadedAssetsCount, 0);
    assert.equal(result.reusedAssetsCount, 0);
  }

  assert.equal(calls.length, 2);
  assert.equal(
    calls[0].url,
    'https://api.github.com/repos/imag-studio/imag-web/contents/index.html?ref=main'
  );
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].auth, 'Bearer secret-token-xyz');

  assert.equal(
    calls[1].url,
    'https://api.github.com/repos/imag-studio/imag-web/contents/index.html'
  );
  assert.equal(calls[1].method, 'PUT');

  const putPayload = JSON.parse(calls[1].body || '{}') as {
    sha?: string;
    branch?: string;
    content?: string;
  };
  assert.equal(putPayload.sha, 'existing-sha-12345');
  assert.equal(putPayload.branch, 'main');
  assert.equal(Buffer.from(putPayload.content || '', 'base64').toString('utf-8'), sampleHtml);
});

test('publishRootIndexHtmlToGitHub creates index.html without sha when GET returns 404', async () => {
  let putBody: Record<string, unknown> = {};

  const mockFetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    if ((init?.method || 'GET') === 'GET') {
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    }
    putBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    return new Response(JSON.stringify({ commit: { sha: 'first-commit' } }), { status: 201 });
  }) as typeof fetch;

  const result = await publishRootIndexHtmlToGitHub({
    html: '<!doctype html><html><body>IMAG</body></html>',
    env: {
      GITHUB_TOKEN: 'secret-token-xyz',
      GITHUB_OWNER: 'imag-studio',
      GITHUB_REPO: 'imag-web',
      GITHUB_BRANCH: 'main',
    },
    fetchImpl: mockFetch,
  });

  assert.equal(result.ok, true);
  assert.equal('sha' in putBody, false);
});

test('publishRootIndexHtmlToGitHub uploads new assets, updates changed assets with sha, and skips unchanged assets', async () => {
  const newBytes = new TextEncoder().encode('new-webp-binary');
  const unchangedBytes = new TextEncoder().encode('same-webp-binary');
  const changedBytes = new TextEncoder().encode('updated-webp-binary');
  const unchangedSha = await computeGitBlobShaHex(unchangedBytes);

  const calls: Array<{ url: string; method: string; body?: Record<string, unknown> }> = [];

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method || 'GET';
    const body =
      typeof init?.body === 'string'
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : undefined;
    calls.push({ url, method, body });

    if (method === 'GET') {
      if (url.includes('assets/hero-new.webp')) {
        return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
      }
      if (url.includes('assets/gallery-same.webp')) {
        return new Response(JSON.stringify({ sha: unchangedSha }), { status: 200 });
      }
      if (url.includes('assets/gallery-changed.webp')) {
        return new Response(JSON.stringify({ sha: 'old-blob-sha-000' }), { status: 200 });
      }
      if (url.includes('index.html')) {
        return new Response(JSON.stringify({ sha: 'index-sha-111' }), { status: 200 });
      }
    }

    return new Response(JSON.stringify({ commit: { sha: 'commit-assets-ok' } }), { status: 200 });
  }) as typeof fetch;

  const result = await publishRootIndexHtmlToGitHub({
    html: '<!doctype html><html><body><img src="./assets/hero-new.webp"></body></html>',
    assets: [
      {
        path: 'assets/hero-new.webp',
        contentBase64: Buffer.from(newBytes).toString('base64'),
      },
      {
        path: 'assets/gallery-same.webp',
        contentBase64: Buffer.from(unchangedBytes).toString('base64'),
      },
      {
        path: 'assets/gallery-changed.webp',
        contentBase64: Buffer.from(changedBytes).toString('base64'),
      },
    ],
    env: {
      GITHUB_TOKEN: 'secret-token-xyz',
      GITHUB_OWNER: 'imag-studio',
      GITHUB_REPO: 'imag-web',
      GITHUB_BRANCH: 'main',
    },
    fetchImpl: mockFetch,
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.uploadedAssetsCount, 2);
    assert.equal(result.reusedAssetsCount, 1);
  }

  // Verify PUT was NOT called for gallery-same.webp
  assert.equal(
    calls.some((c) => c.method === 'PUT' && c.url.includes('assets/gallery-same.webp')),
    false
  );
  // Verify PUT for hero-new.webp had no sha
  const heroPut = calls.find((c) => c.method === 'PUT' && c.url.includes('assets/hero-new.webp'));
  assert.ok(heroPut);
  assert.equal('sha' in (heroPut.body || {}), false);

  // Verify PUT for gallery-changed.webp included old sha (preventing HTTP 422)
  const changedPut = calls.find(
    (c) => c.method === 'PUT' && c.url.includes('assets/gallery-changed.webp')
  );
  assert.ok(changedPut);
  assert.equal(changedPut.body?.sha, 'old-blob-sha-000');
});

test('isValidAssetRepoPath and publisher reject unsafe paths outside assets/', async () => {
  assert.equal(isValidAssetRepoPath('assets/portada-ab12cd34.webp'), true);
  assert.equal(isValidAssetRepoPath('../secret.txt'), false);
  assert.equal(isValidAssetRepoPath('assets/evil.js'), false);
  assert.equal(isValidAssetRepoPath('/assets/hero.webp'), false);
  assert.equal(isValidAssetRepoPath('assets/sub/hero.webp'), false);

  const result = await publishRootIndexHtmlToGitHub({
    html: '<!doctype html><html><body>IMAG</body></html>',
    assets: [{ path: '../evil.html', contentBase64: Buffer.from('bad').toString('base64') }],
    env: {
      GITHUB_TOKEN: 'secret-token-xyz',
      GITHUB_OWNER: 'imag-studio',
      GITHUB_REPO: 'imag-web',
      GITHUB_BRANCH: 'main',
    },
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 400);
  }
});

test('publishRootIndexHtmlToGitHub returns exact GitHub API error message on failure', async () => {
  const mockFetch = (async () =>
    new Response(JSON.stringify({ message: 'Bad credentials' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;

  const result = await publishRootIndexHtmlToGitHub({
    html: '<!doctype html><html><body>IMAG</body></html>',
    env: {
      GITHUB_TOKEN: 'bad-token-123',
      GITHUB_OWNER: 'imag-studio',
      GITHUB_REPO: 'imag-web',
      GITHUB_BRANCH: 'main',
    },
    fetchImpl: mockFetch,
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 401);
    assert.equal(result.error, 'Bad credentials');
  }
});

test('publishRootIndexHtmlToGitHub blocks accidental token leakage in HTML', async () => {
  const result = await publishRootIndexHtmlToGitHub({
    html: '<html><body>ghp_super_secret_token_98765</body></html>',
    env: {
      GITHUB_TOKEN: 'ghp_super_secret_token_98765',
      GITHUB_OWNER: 'imag-studio',
      GITHUB_REPO: 'imag-web',
      GITHUB_BRANCH: 'main',
    },
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 400);
  }
});

test('extractGitHubApiErrorMessage extracts message and nested error details', () => {
  assert.equal(
    extractGitHubApiErrorMessage(
      JSON.stringify({
        message: 'Invalid request',
        errors: [{ message: 'sha was not supplied' }],
      }),
      422
    ),
    'Invalid request (sha was not supplied)'
  );
});
