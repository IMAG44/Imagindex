import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCloudflareMiddlewareSource,
  buildSubdomainUrl,
  extractEmbeddedImagesForSubdomain,
  normalizeSubdomain,
  ROOT_DOMAIN,
  sanitizeSafeHref,
  validateSubdomain,
} from './publish';
import { exportStandaloneHtml } from './editor';
import { DEFAULT_SITE_CONFIG, DEFAULT_THEME } from '../data/templates';
import type { EditorDocument } from '../types/site';

test('normalizeSubdomain cleans user input and strips accidental root domain', () => {
  assert.equal(normalizeSubdomain('1'), '1');
  assert.equal(normalizeSubdomain('  1.imag.com.mx  '), '1');
  assert.equal(normalizeSubdomain('https://Boda Sofía.imag.com.mx/'), 'boda-sofia');
  assert.equal(normalizeSubdomain('XV_Isabella 2026'), 'xv-isabella-2026');
});

test('validateSubdomain enforces valid DNS labels and always binds to imag.com.mx', () => {
  const numeric = validateSubdomain('1');
  assert.equal(numeric.valid, true);
  assert.equal(numeric.fullDomain, `1.${ROOT_DOMAIN}`);
  assert.equal(numeric.liveUrl, 'https://1.imag.com.mx');
  assert.equal(numeric.repoPath, 'public/sites/1/index.html');

  const wedding = validateSubdomain('sofia-alejandro');
  assert.equal(wedding.valid, true);
  assert.equal(wedding.liveUrl, 'https://sofia-alejandro.imag.com.mx');

  assert.equal(validateSubdomain('').valid, false);
  assert.equal(validateSubdomain('www').valid, false);
  assert.equal(validateSubdomain('api').valid, false);
  assert.equal(validateSubdomain('../etc/passwd').valid, false);
  assert.equal(validateSubdomain('a'.repeat(64)).valid, false);
});

test('buildSubdomainUrl falls back to root imag.com.mx on invalid input', () => {
  assert.equal(buildSubdomainUrl('1'), 'https://1.imag.com.mx');
  assert.equal(buildSubdomainUrl('www'), 'https://imag.com.mx');
});

test('sanitizeSafeHref blocks javascript and data schemes', () => {
  assert.equal(sanitizeSafeHref('https://eventos.imag.com.mx'), 'https://eventos.imag.com.mx');
  assert.equal(sanitizeSafeHref('mailto:hola@imag.com.mx'), 'mailto:hola@imag.com.mx');
  assert.equal(sanitizeSafeHref('#portafolio'), '#portafolio');
  assert.equal(sanitizeSafeHref('javascript:alert(1)'), '#');
  assert.equal(sanitizeSafeHref('data:text/html,<script>alert(1)</script>'), '#');
});

test('buildCloudflareMiddlewareSource routes *.imag.com.mx to /sites/<subdomain>/index.html', () => {
  const source = buildCloudflareMiddlewareSource();
  assert.ok(source.includes('imag.com.mx'));
  assert.ok(source.includes('/sites/${subdomain}/index.html'));
});

test('exportStandaloneHtml embeds subdomain canonical metadata when subdomain is provided', () => {
  const doc: EditorDocument = {
    templateId: 'imag-001',
    templateName: 'IMAG Editorial Clásico',
    config: structuredClone(DEFAULT_SITE_CONFIG),
    theme: DEFAULT_THEME,
    sections: {
      portfolio: true,
      services: true,
      invitations: true,
      floatingWhatsApp: true,
    },
  };

  const html = exportStandaloneHtml(doc, { subdomain: '1' });
  assert.ok(html.includes('<link rel="canonical" href="https://1.imag.com.mx" />'));
  assert.ok(html.includes('<meta property="og:url" content="https://1.imag.com.mx" />'));
});

test('extractEmbeddedImagesForSubdomain extracts and deduplicates base64 photos to static paths', () => {
  const doc: EditorDocument = {
    templateId: 'imag-001',
    templateName: 'IMAG Editorial Clásico',
    config: structuredClone(DEFAULT_SITE_CONFIG),
    theme: DEFAULT_THEME,
    sections: {
      portfolio: true,
      services: true,
      invitations: true,
      floatingWhatsApp: true,
    },
  };

  const sampleJpg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD=';
  const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
  doc.config.hero.imageUrl = sampleJpg;
  doc.config.portfolio[0].imageUrl = sampleJpg; // duplicate should reuse img-01.jpg
  doc.config.portfolio[1].imageUrl = samplePng;

  const { cleanedDocument, assets } = extractEmbeddedImagesForSubdomain('1', doc);
  assert.equal(assets.length, 2);
  assert.equal(assets[0].filename, 'img-01.jpg');
  assert.equal(assets[0].publicPath, '/sites/1/assets/img-01.jpg');
  assert.equal(assets[1].filename, 'img-02.png');
  assert.equal(assets[1].publicPath, '/sites/1/assets/img-02.png');
  assert.equal(cleanedDocument.config.hero.imageUrl, '/sites/1/assets/img-01.jpg');
  assert.equal(cleanedDocument.config.portfolio[0].imageUrl, '/sites/1/assets/img-01.jpg');
  assert.equal(cleanedDocument.config.portfolio[1].imageUrl, '/sites/1/assets/img-02.png');
  // Original untouched URL remains intact
  assert.equal(cleanedDocument.config.portfolio[2].imageUrl, doc.config.portfolio[2].imageUrl);
});
