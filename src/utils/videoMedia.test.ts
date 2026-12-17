import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PORTFOLIO_CATEGORIES,
  buildPortfolioFilterTabs,
  formatVideoTimecode,
  parseVideoSource,
  resolveBeforeAfterSection,
  resolvePortfolioCategories,
  resolveReelsSection,
} from './videoMedia';
import type { PortfolioPhoto } from '../types/site';

test('parseVideoSource parses YouTube watch, shortlink, Shorts, and embed URLs safely', () => {
  const watch = parseVideoSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(watch?.provider, 'youtube');
  assert.equal(watch?.id, 'dQw4w9WgXcQ');
  assert.match(watch?.embedUrl || '', /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
  assert.match(watch?.backgroundEmbedUrl || '', /mute=1/);
  assert.match(watch?.backgroundEmbedUrl || '', /loop=1/);
  assert.equal(watch?.thumbnailUrl, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');

  const shortLink = parseVideoSource('https://youtu.be/dQw4w9WgXcQ?t=12');
  assert.equal(shortLink?.provider, 'youtube');
  assert.equal(shortLink?.id, 'dQw4w9WgXcQ');

  const shorts = parseVideoSource('https://www.youtube.com/shorts/dQw4w9WgXcQ');
  assert.equal(shorts?.provider, 'youtube');
  assert.equal(shorts?.id, 'dQw4w9WgXcQ');
});

test('parseVideoSource parses Vimeo URLs and direct MP4/WebM streams', () => {
  const vimeo = parseVideoSource('https://vimeo.com/76979871');
  assert.equal(vimeo?.provider, 'vimeo');
  assert.equal(vimeo?.id, '76979871');
  assert.match(vimeo?.embedUrl || '', /^https:\/\/player\.vimeo\.com\/video\/76979871\?/);
  assert.match(vimeo?.backgroundEmbedUrl || '', /background=1/);

  const mp4 = parseVideoSource('https://cdn.imag.com.mx/reels/hero-loop.mp4?v=2');
  assert.equal(mp4?.provider, 'direct');
  assert.equal(mp4?.directUrl, 'https://cdn.imag.com.mx/reels/hero-loop.mp4?v=2');

  const webm = parseVideoSource('./assets/boda-teaser.webm');
  assert.equal(webm?.provider, 'direct');
  assert.equal(webm?.directUrl, './assets/boda-teaser.webm');
});

test('parseVideoSource rejects unsafe javascript:, data:, traversal, and malformed IDs', () => {
  assert.equal(parseVideoSource('javascript:alert(1)'), null);
  assert.equal(parseVideoSource('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(parseVideoSource('https://youtube.com/watch?v=notvalid'), null);
  assert.equal(parseVideoSource('https://vimeo.com/not-a-number'), null);
  assert.equal(parseVideoSource('/../../etc/passwd.mp4'), null);
  assert.equal(parseVideoSource('https://example.com/page-without-video'), null);
});

test('resolvePortfolioCategories & buildPortfolioFilterTabs support custom editable categories', () => {
  const samplePhotos: PortfolioPhoto[] = [
    {
      id: 'p1',
      title: 'Boda',
      category: 'Bodas',
      location: 'GDL',
      year: '2026',
      imageUrl: '/a.jpg',
      layout: 'standard',
    },
    {
      id: 'p2',
      title: 'Drone Hacienda',
      category: 'Video / Drone',
      location: 'Tequila',
      year: '2026',
      imageUrl: '/b.jpg',
      layout: 'standard',
      mediaType: 'video',
      videoUrl: 'https://youtu.be/dQw4w9WgXcQ',
    },
  ];

  const categories = resolvePortfolioCategories({
    portfolioCategories: ['Bodas', 'Destino', 'Sesión Estudio'],
    portfolio: samplePhotos,
  });
  assert.ok(categories.includes('Bodas'));
  assert.ok(categories.includes('Destino'));
  assert.ok(categories.includes('Sesión Estudio'));
  assert.ok(categories.includes('Video / Drone'));
  assert.equal(DEFAULT_PORTFOLIO_CATEGORIES.length, 5);

  const publicTabs = buildPortfolioFilterTabs(samplePhotos, categories, false);
  assert.deepEqual(publicTabs, ['Todo', 'Bodas', 'Video / Drone']);

  const editorTabs = buildPortfolioFilterTabs(samplePhotos, categories, true);
  assert.ok(editorTabs.includes('Destino'));
  assert.ok(editorTabs.includes('Sesión Estudio'));
});

test('optional Phase 2 sections default to disabled for backward compatibility', () => {
  const reels = resolveReelsSection(undefined);
  assert.equal(reels.enabled, false);
  assert.ok(reels.items.length >= 1);

  const beforeAfter = resolveBeforeAfterSection(undefined);
  assert.equal(beforeAfter.enabled, false);
  assert.ok(beforeAfter.beforeLabel.length > 0);
  assert.ok(beforeAfter.afterLabel.length > 0);
});

test('formatVideoTimecode formats fractional seconds cleanly', () => {
  assert.equal(formatVideoTimecode(0), '00:00.0');
  assert.equal(formatVideoTimecode(65.46), '01:05.4');
});
