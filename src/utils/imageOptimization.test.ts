import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SITE_CONFIG, DEFAULT_THEME } from '../data/templates';
import type { EditorDocument } from '../types/site';
import {
  IMAGE_MAX_WIDTHS,
  analyzePageWeight,
  clampWebpQuality,
  formatFocalPoint,
  parseFocalPoint,
  prepareDocumentForGitHubAssetsPublish,
  resolveMediaSettings,
} from './imageOptimization';

function makeBaseDoc(): EditorDocument {
  return {
    templateId: 'imag-001',
    templateName: 'IMAG Editorial Clásico',
    config: structuredClone(DEFAULT_SITE_CONFIG),
    theme: { ...DEFAULT_THEME },
    sections: {
      portfolio: true,
      services: true,
      invitations: true,
      floatingWhatsApp: true,
    },
  };
}

test('IMAGE_MAX_WIDTHS enforces 1920px hero, 1200px gallery, and 600px thumbnail caps', () => {
  assert.equal(IMAGE_MAX_WIDTHS.hero, 1920);
  assert.equal(IMAGE_MAX_WIDTHS.gallery, 1200);
  assert.equal(IMAGE_MAX_WIDTHS.thumbnail, 600);
});

test('clampWebpQuality bounds quality to 70..90 with 82 default', () => {
  assert.equal(clampWebpQuality(undefined), 82);
  assert.equal(clampWebpQuality(50), 70);
  assert.equal(clampWebpQuality(99), 90);
  assert.equal(clampWebpQuality(84), 84);
});

test('formatFocalPoint and parseFocalPoint handle percentages and keywords', () => {
  assert.equal(formatFocalPoint(50.4, 24.7), '50% 25%');
  assert.equal(formatFocalPoint(-10, 140), '0% 100%');
  assert.deepEqual(parseFocalPoint('50% 25%'), { x: 50, y: 25 });
  assert.deepEqual(parseFocalPoint('66% center'), { x: 66, y: 50 });
  assert.deepEqual(parseFocalPoint('center 18%'), { x: 50, y: 18 });
  assert.deepEqual(parseFocalPoint('top'), { x: 50, y: 0 });
});

test('analyzePageWeight classifies green (<3MB), yellow (3-8MB), and red (>8MB) and identifies heaviest image', () => {
  const lightConfig = structuredClone(DEFAULT_SITE_CONFIG);
  const greenReport = analyzePageWeight(lightConfig);
  assert.equal(greenReport.status, 'green');
  assert.ok(greenReport.totalMB < 3);
  assert.ok(greenReport.estimated4gSeconds > 0);
  assert.equal(greenReport.heaviestImage?.label, 'Portada principal');

  // Inject ~4.5 MB base64 data URL into a gallery photo -> yellow
  const mediumPayload = 'A'.repeat(6_000_000); // ~4.5 MB decoded
  const yellowConfig = structuredClone(DEFAULT_SITE_CONFIG);
  yellowConfig.portfolio[0].title = 'Foto Pesada Boda';
  yellowConfig.portfolio[0].imageUrl = `data:image/webp;base64,${mediumPayload}`;
  const yellowReport = analyzePageWeight(yellowConfig);
  assert.equal(yellowReport.status, 'yellow');
  assert.equal(yellowReport.heaviestImage?.label, 'Foto Pesada Boda');

  // Inject ~9.5 MB decoded -> red
  const heavyPayload = 'A'.repeat(12_800_000);
  const redConfig = structuredClone(DEFAULT_SITE_CONFIG);
  redConfig.hero.imageUrl = `data:image/webp;base64,${heavyPayload}`;
  const redReport = analyzePageWeight(redConfig);
  assert.equal(redReport.status, 'red');
  assert.equal(redReport.heaviestImage?.label, 'Portada principal');
});

test('prepareDocumentForGitHubAssetsPublish extracts local/data images to ./assets/*.webp and preserves external https:// URLs', async () => {
  const doc = makeBaseDoc();
  doc.config.hero.imageUrl = '/src/assets/images/hero-boda-arco.jpg';
  doc.config.portfolio = [
    {
      ...doc.config.portfolio[0],
      title: 'Sofía & Alejandro',
      imageUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
    },
    {
      ...doc.config.portfolio[1],
      title: 'Foto Externa CDN',
      imageUrl: 'https://cdn.example.com/editorial-photo.webp',
    },
  ];

  const result = await prepareDocumentForGitHubAssetsPublish(doc, async (_url, opts) => ({
    dataUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
    lqipDataUrl: opts.includeLqip
      ? 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA='
      : null,
  }));

  assert.equal(result.failedImages.length, 0);
  assert.equal(result.preservedExternalCount, 1);
  assert.equal(result.convertedCount, 2);
  assert.equal(result.assets.length, 2);
  assert.match(result.document.config.hero.imageUrl, /^\.\/assets\/portada-[a-f0-9]{8}\.webp$/);
  assert.match(
    result.document.config.portfolio[0].imageUrl,
    /^\.\/assets\/sofia-alejandro-[a-f0-9]{8}\.webp$/
  );
  assert.equal(
    result.document.config.portfolio[1].imageUrl,
    'https://cdn.example.com/editorial-photo.webp'
  );
  assert.ok(result.lqipBySrc[result.document.config.portfolio[0].imageUrl]);
  assert.equal(resolveMediaSettings(doc.config).webpQuality, 82);
});
