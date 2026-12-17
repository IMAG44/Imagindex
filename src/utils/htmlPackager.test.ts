import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeScaledDimensions,
  inlineDocumentImages,
  isUnportableImageUrl,
} from './htmlPackager';
import { exportStandaloneHtml } from './editor';
import { DEFAULT_SITE_CONFIG, DEFAULT_THEME } from '../data/templates';
import type { EditorDocument } from '../types/site';

function createSampleDocument(): EditorDocument {
  return {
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
}

test('computeScaledDimensions downscales proportionally without upscaling', () => {
  assert.deepEqual(computeScaledDimensions(3200, 2000, 1600), { width: 1600, height: 1000 });
  assert.deepEqual(computeScaledDimensions(2400, 1600, 1200), { width: 1200, height: 800 });
  assert.deepEqual(computeScaledDimensions(900, 600, 1200), { width: 900, height: 600 });
});

test('isUnportableImageUrl flags /src/ and blob: URLs while allowing data: and https:', () => {
  assert.equal(isUnportableImageUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isUnportableImageUrl('blob:https://imag.com.mx/1234'), true);
  assert.equal(isUnportableImageUrl('data:image/jpeg;base64,AAAA'), false);
  assert.equal(isUnportableImageUrl('https://cdn.example.com/photo.jpg'), false);
});

test('inlineDocumentImages converts hero (1600px) and portfolio (1200px) to Base64 JPEG and leaves zero /src/ or blob: links', async () => {
  const doc = createSampleDocument();
  doc.config.portfolio[0].imageUrl = 'blob:http://localhost:3000/fake-blob-id';
  doc.config.whatsappNumber = '+52 (33) 9988-7766';

  const seenWidths = new Map<string, number>();
  const progressCalls: Array<[number, number]> = [];

  const result = await inlineDocumentImages(
    doc,
    async (url, opts) => {
      seenWidths.set(opts.label, opts.maxWidth);
      assert.equal(opts.quality, 0.82);
      return `data:image/jpeg;base64,MOCK_${opts.maxWidth}_${Buffer.from(url).toString('base64').slice(0, 12)}`;
    },
    (completed, total) => progressCalls.push([completed, total])
  );

  assert.equal(result.failedImages.length, 0);
  assert.equal(result.totalCount, 1 + doc.config.portfolio.length);
  assert.equal(result.convertedCount, result.totalCount);
  assert.equal(seenWidths.get('Foto principal de portada'), 1600);
  assert.equal(seenWidths.get(doc.config.portfolio[0].title), 1200);
  assert.equal(progressCalls[progressCalls.length - 1][0], result.totalCount);

  const html = exportStandaloneHtml(result.document, { subdomain: '1' });
  assert.equal(html.includes('/src/'), false, 'HTML must not contain /src/ paths');
  assert.equal(html.includes('blob:'), false, 'HTML must not contain blob: URLs');
  assert.ok(html.includes('data:image/jpeg;base64,MOCK_1600_'));
  assert.ok(html.includes('data:image/jpeg;base64,MOCK_1200_'));

  // Verify edited WhatsApp number is updated across ALL wa.me links (navbar, hero, 4 services, invitations, footer, floating)
  const waMatches = html.match(/https:\/\/wa\.me\/523399887766/g) || [];
  assert.ok(
    waMatches.length >= 9,
    `Expected at least 9 updated wa.me/523399887766 links, got ${waMatches.length}`
  );
  assert.equal(
    html.includes('wa.me/523310000000'),
    false,
    'Old default WhatsApp number must not remain anywhere in exported HTML'
  );
});

test('inlineDocumentImages reports failures and replaces broken /src/ or blob: with inline SVG fallback', async () => {
  const doc = createSampleDocument();
  doc.config.portfolio[0].imageUrl = 'blob:http://localhost:3000/broken-blob';
  doc.config.portfolio[1].imageUrl = 'https://blocked-cors.example.com/pic.jpg';

  const result = await inlineDocumentImages(doc, async (url) => {
    if (url.startsWith('blob:') || url.includes('blocked-cors')) return null;
    return 'data:image/jpeg;base64,OK';
  });

  assert.equal(result.failedImages.length, 2);
  assert.ok(result.document.config.portfolio[0].imageUrl.startsWith('data:image/svg+xml;base64,'));
  const html = exportStandaloneHtml(result.document);
  assert.equal(html.includes('blob:'), false);
  assert.equal(html.includes('/src/'), false);
});
