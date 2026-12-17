import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SITE_CONFIG, DEFAULT_THEME, IMAG_TEMPLATES } from '../data/templates';
import {
  createHistory,
  exportStandaloneHtml,
  filterTemplates,
  pushHistory,
  redoHistory,
  undoHistory,
} from './editor';
import type { EditorDocument } from '../types/site';

test('IMAG_TEMPLATES provides exactly 100 unique IMAG-branded templates', () => {
  assert.equal(IMAG_TEMPLATES.length, 100);

  const uniqueIds = new Set(IMAG_TEMPLATES.map((t) => t.id));
  const uniqueNames = new Set(IMAG_TEMPLATES.map((t) => t.name));
  assert.equal(uniqueIds.size, 100);
  assert.equal(uniqueNames.size, 100);

  for (const template of IMAG_TEMPLATES) {
    assert.equal(template.config.studioName, 'IMAG');
    assert.equal(template.config.domain, 'imag.com.mx');
    assert.equal(template.config.digitalInvitations.demoUrl, 'https://eventos.imag.com.mx');
    assert.equal(template.config.portfolio.length, 9);
    assert.equal(template.config.services.length, 4);
    assert.match(template.theme.bg, /^#[0-9A-Fa-f]{6}$/);
    assert.match(template.theme.accent, /^#[0-9A-Fa-f]{6}$/);
  }
});

test('Template #001 preserves original default IMAG landing page verbatim', () => {
  const first = IMAG_TEMPLATES[0];
  assert.equal(first.id, 'imag-001');
  assert.equal(first.name, 'IMAG Editorial Clásico');
  assert.equal(first.theme.bg, '#0A0A0A');
  assert.equal(first.theme.accent, '#C8A97E');
  assert.equal(first.config.hero.title, DEFAULT_SITE_CONFIG.hero.title);
  assert.equal(first.config.location, DEFAULT_SITE_CONFIG.location);
});

test('filterTemplates supports category filtering and accent-insensitive search', () => {
  const xvTemplates = filterTemplates(IMAG_TEMPLATES, 'XV Años Alta Costura', '');
  assert.equal(xvTemplates.length, 10);

  const marfilMatches = filterTemplates(IMAG_TEMPLATES, 'Todas', 'marfil');
  assert.ok(marfilMatches.length >= 5);

  const accentedSearch = filterTemplates(IMAG_TEMPLATES, 'Todas', 'clasico');
  assert.ok(accentedSearch.some((t) => t.id === 'imag-001'));
});

test('history stack pushes, undoes, and redoes cleanly', () => {
  let history = createHistory('v1');
  history = pushHistory(history, 'v2');
  history = pushHistory(history, 'v3');
  assert.equal(history.present, 'v3');

  history = undoHistory(history);
  assert.equal(history.present, 'v2');
  assert.equal(history.future.length, 1);

  history = redoHistory(history);
  assert.equal(history.present, 'v3');

  history = undoHistory(undoHistory(undoHistory(history)));
  assert.equal(history.present, 'v1');
});

test('exportStandaloneHtml generates valid escaped HTML containing current studio edits', () => {
  const doc: EditorDocument = {
    templateId: 'imag-001',
    templateName: 'IMAG Editorial Clásico',
    config: {
      ...structuredClone(DEFAULT_SITE_CONFIG),
      hero: {
        ...DEFAULT_SITE_CONFIG.hero,
        title: 'Boda <Sofía & Alejandro> "2026"',
      },
    },
    theme: DEFAULT_THEME,
    sections: {
      portfolio: true,
      services: true,
      invitations: true,
      floatingWhatsApp: true,
    },
  };

  const html = exportStandaloneHtml(doc);
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(html.includes('Boda &lt;Sofía &amp; Alejandro&gt; &quot;2026&quot;'));
  assert.ok(html.includes('https://wa.me/523312345678'));
  assert.ok(html.includes('https://eventos.imag.com.mx'));
  assert.ok(html.includes('<link rel="canonical" href="https://imag.com.mx" />'));

  // Must contain zero editor UI controls or secret references
  for (const forbidden of [
    '100 Plantillas',
    'Predeterminada',
    'Vista previa',
    'CAMBIAR FOTO DE PORTADA',
    'Cambiar foto de portada',
    'contenteditable',
    'GITHUB_TOKEN',
  ]) {
    assert.equal(html.includes(forbidden), false, `Exported HTML must not include "${forbidden}"`);
  }
});

test('exportStandaloneHtml combines user siteContent with switched template design, palette, layout, and typography', () => {
  const marfil = IMAG_TEMPLATES.find((t) => t.id === 'imag-004')!;
  const customContent = structuredClone(DEFAULT_SITE_CONFIG);
  customContent.hero.title = 'Mi Contenido Personalizado IMAG';
  customContent.hero.imageUrl = 'data:image/jpeg;base64,CUSTOM_HERO_DATA';
  customContent.whatsappNumber = '523399887766';
  customContent.email = 'hola@imag-personal.com.mx';

  const doc: EditorDocument = {
    templateId: marfil.id,
    templateName: marfil.name,
    config: customContent,
    theme: { ...marfil.theme },
    sections: {
      portfolio: true,
      services: true,
      invitations: true,
      floatingWhatsApp: true,
    },
  };

  const html = exportStandaloneHtml(doc);
  // User content preserved 100%
  assert.ok(html.includes('Mi Contenido Personalizado IMAG'));
  assert.ok(html.includes('data:image/jpeg;base64,CUSTOM_HERO_DATA'));
  assert.ok(html.includes('https://wa.me/523399887766'));
  assert.ok(html.includes('hola@imag-personal.com.mx'));

  // Active template design & typography applied
  assert.ok(html.includes(`data-template-id="${marfil.id}"`));
  assert.ok(html.includes(`--bg: ${marfil.theme.bg};`));
  assert.ok(html.includes(`--font-display: "${marfil.theme.displayFont}"`));
  assert.ok(html.includes('--heading-weight:'));
  assert.ok(html.includes('--heading-transform:'));
  assert.ok(html.includes('hero-split') || html.includes('hero-center') || html.includes('hero-left'));
});

test('exportStandaloneHtml includes lazy loading, blur-up preview, hero focal point, and optional image protection', () => {
  const customContent = structuredClone(DEFAULT_SITE_CONFIG);
  customContent.hero.objectPosition = '50% 25%';
  customContent.portfolio[0].imageUrl = './assets/boda-01.webp';
  customContent.portfolio[0].objectPosition = '42% 30%';
  customContent.mediaSettings = {
    webpQuality: 82,
    watermarkEnabled: false,
    watermarkText: 'IMAG',
    watermarkOpacity: 28,
    protectImages: true,
  };

  const doc: EditorDocument = {
    templateId: 'imag-001',
    templateName: 'IMAG Editorial Clásico',
    config: customContent,
    theme: DEFAULT_THEME,
    sections: {
      portfolio: true,
      services: true,
      invitations: true,
      floatingWhatsApp: true,
    },
  };

  const htmlProtected = exportStandaloneHtml(doc, {
    lqipBySrc: {
      './assets/boda-01.webp': 'data:image/jpeg;base64,TINYLQIP',
    },
  });

  assert.ok(htmlProtected.includes('background-position: 50% 25%;'));
  assert.ok(htmlProtected.includes('loading="lazy" decoding="async"'));
  assert.ok(htmlProtected.includes("url('data:image/jpeg;base64,TINYLQIP')"));
  assert.ok(htmlProtected.includes('object-position:42% 30%;'));
  assert.ok(htmlProtected.includes("document.addEventListener('contextmenu'"));
  assert.ok(htmlProtected.includes("document.addEventListener('dragstart'"));
  assert.ok(htmlProtected.includes('-webkit-user-drag: none'));

  // When protectImages is false, contextmenu blocking script is omitted
  const docUnprotected: EditorDocument = {
    ...doc,
    config: {
      ...customContent,
      mediaSettings: {
        ...customContent.mediaSettings,
        protectImages: false,
      },
    },
  };
  const htmlUnprotected = exportStandaloneHtml(docUnprotected);
  assert.equal(htmlUnprotected.includes("document.addEventListener('contextmenu'"), false);
  assert.ok(htmlUnprotected.includes('loading="lazy" decoding="async"'));
});

test('exportStandaloneHtml supports Phase 2 Hero Video, Facade video cards, category filters, Reels 9:16, and Before/After slider', () => {
  const customContent = structuredClone(DEFAULT_SITE_CONFIG);
  customContent.hero.videoEnabled = true;
  customContent.hero.videoUrl = 'https://cdn.imag.com.mx/hero-loop.mp4';
  customContent.portfolioCategories = ['Bodas', 'Video / Drone', 'Destino'];
  customContent.portfolio[0] = {
    ...customContent.portfolio[0],
    title: 'Highlight Boda Tequila',
    category: 'Video / Drone',
    mediaType: 'video',
    videoUrl: 'https://youtu.be/dQw4w9WgXcQ',
  };
  customContent.reelsSection = {
    enabled: true,
    kicker: 'Cine Vertical',
    heading: 'Reels IMAG',
    description: 'Clips verticales 9:16',
    items: [
      {
        id: 'r1',
        title: 'Reel Hacienda',
        category: 'Bodas',
        videoUrl: 'https://vimeo.com/76979871',
        posterUrl: './assets/reel-1.webp',
        durationLabel: '0:22',
      },
    ],
  };
  customContent.beforeAfterSection = {
    enabled: true,
    kicker: 'Color Grading',
    heading: 'Antes y Después',
    description: 'Desliza para comparar',
    beforeImageUrl: './assets/before.webp',
    afterImageUrl: './assets/after.webp',
    beforeLabel: 'Antes RAW',
    afterLabel: 'Después IMAG',
    caption: 'Revelado editorial',
  };

  const doc: EditorDocument = {
    templateId: 'imag-001',
    templateName: 'IMAG Editorial Clásico',
    config: customContent,
    theme: DEFAULT_THEME,
    sections: {
      portfolio: true,
      services: true,
      invitations: true,
      floatingWhatsApp: true,
    },
  };

  const html = exportStandaloneHtml(doc);

  // Hero Video layer with save-data fallback & poster
  assert.ok(html.includes('data-hero-video-provider="direct"'));
  assert.ok(html.includes('https://cdn.imag.com.mx/hero-loop.mp4'));
  assert.ok(html.includes('conn.saveData'));

  // Facade Embed: ZERO static <iframe> tags in initial HTML; only data attributes + Play badge
  assert.equal(html.includes('<iframe'), false);
  assert.ok(html.includes('data-video-provider="youtube"'));
  assert.ok(html.includes('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'));
  assert.ok(html.includes('class="play-badge"'));

  // Category filter buttons
  assert.ok(html.includes('data-filter="Todo"'));
  assert.ok(html.includes('data-filter="Video / Drone"'));

  // Reels 9:16 section
  assert.ok(html.includes('id="reels"'));
  assert.ok(html.includes('https://player.vimeo.com/video/76979871'));

  // Before/After comparison slider
  assert.ok(html.includes('id="antes-despues"'));
  assert.ok(html.includes('Antes RAW'));
  assert.ok(html.includes('Después IMAG'));
  assert.ok(html.includes('./assets/before.webp'));
  assert.ok(html.includes('./assets/after.webp'));
});

