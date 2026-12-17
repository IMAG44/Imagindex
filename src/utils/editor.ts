import type { EditorDocument, ImagTemplate, TemplateCategory } from '../types/site';
import { buildWhatsAppUrl } from './studio';
import { ROOT_DOMAIN, sanitizeSafeHref, validateSubdomain } from './publish';
import { resolveThemeVisuals } from './templateSeparation';
import { resolveMediaSettings } from './imageOptimization';
import {
  buildPortfolioFilterTabs,
  parseVideoSource,
  resolveBeforeAfterSection,
  resolvePortfolioCategories,
  resolveReelsSection,
} from './videoMedia';

export interface HistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

const MAX_HISTORY_ENTRIES = 30;

export function createHistory<T>(initial: T): HistoryStack<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistory<T>(stack: HistoryStack<T>, next: T): HistoryStack<T> {
  const nextPast = [...stack.past, stack.present].slice(-MAX_HISTORY_ENTRIES);
  return {
    past: nextPast,
    present: next,
    future: [],
  };
}

export function undoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1];
  return {
    past: stack.past.slice(0, -1),
    present: previous,
    future: [stack.present, ...stack.future],
  };
}

export function redoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0];
  return {
    past: [...stack.past, stack.present],
    present: next,
    future: stack.future.slice(1),
  };
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterTemplates(
  templates: readonly ImagTemplate[],
  category: 'Todas' | TemplateCategory,
  query: string
): ImagTemplate[] {
  const normalizedQuery = normalizeSearchText(query);

  return templates.filter((template) => {
    const matchesCategory = category === 'Todas' || template.category === category;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;

    const haystack = normalizeSearchText(
      `${template.code} ${template.name} ${template.category} ${template.summary} ${template.theme.name} ${template.theme.displayFont}`
    );
    return haystack.includes(normalizedQuery);
  });
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ExportHtmlOptions {
  subdomain?: string;
  canonicalUrl?: string;
  lqipBySrc?: Record<string, string>;
}

/**
 * Generates a clean standalone HTML file ready for Cloudflare Pages or static hosting,
 * combining the user's current siteContent with the active template's full visual design,
 * color palette, layout, typography, Phase 1 image optimization, and Phase 2 video/portfolio modules.
 */
export function exportStandaloneHtml(
  doc: EditorDocument,
  options: ExportHtmlOptions = {}
): string {
  const { config, theme, sections } = doc;
  const visuals = resolveThemeVisuals(theme);
  const mediaSettings = resolveMediaSettings(config);
  const portfolioCategories = resolvePortfolioCategories(config);
  const filterTabs = buildPortfolioFilterTabs(config.portfolio, portfolioCategories, false);
  const reelsSection = resolveReelsSection(config);
  const beforeAfterSection = resolveBeforeAfterSection(config);
  const parsedHeroVideo = config.hero.videoEnabled ? parseVideoSource(config.hero.videoUrl) : null;

  const heroPosition =
    config.hero.objectPosition ||
    (theme.heroLayout === 'split'
      ? '62% center'
      : theme.heroLayout === 'center'
        ? 'center center'
        : '66% center');
  const waMain = sanitizeSafeHref(
    buildWhatsAppUrl(config.whatsappNumber, config.whatsappDefaultMessage)
  );
  const waInv = sanitizeSafeHref(
    buildWhatsAppUrl(config.whatsappNumber, config.digitalInvitations.whatsappMessage)
  );
  const demoHref = sanitizeSafeHref(config.digitalInvitations.demoUrl);
  const radiusPx = theme.radius === 'soft' ? '10px' : '0px';

  const subdomainCheck = options.subdomain ? validateSubdomain(options.subdomain) : null;
  const canonicalUrl = options.canonicalUrl
    ? sanitizeSafeHref(options.canonicalUrl)
    : subdomainCheck && subdomainCheck.valid
      ? subdomainCheck.liveUrl
      : `https://${ROOT_DOMAIN}`;

  const isLightOverlayHero = theme.mode === 'light' && visuals.overlayStyle === 'luminous';
  const heroOverlayBg =
    visuals.overlayStyle === 'luminous' && theme.mode === 'light'
      ? `linear-gradient(90deg, rgba(247,244,238,0.92), rgba(247,244,238,0.58) 55%, rgba(247,244,238,0.22))`
      : visuals.overlayStyle === 'dramatic'
        ? `linear-gradient(180deg, rgba(6,6,6,0.72), rgba(6,6,6,0.5) 45%, rgba(6,6,6,0.9))`
        : theme.heroLayout === 'center'
          ? `linear-gradient(180deg, rgba(10,10,10,0.62), rgba(10,10,10,0.48) 50%, rgba(10,10,10,0.85))`
          : `linear-gradient(90deg, rgba(10,10,10,0.88), rgba(10,10,10,0.42))`;

  const heroOverlayTextColor = isLightOverlayHero ? 'var(--text)' : '#F5F5F0';

  const portfolioGridClass =
    theme.gridStyle === 'editorial2'
      ? 'portfolio-grid grid-editorial2'
      : theme.gridStyle === 'asymmetric'
        ? 'portfolio-grid grid-asymmetric'
        : 'portfolio-grid grid-columns3';

  const servicesGridClass =
    visuals.servicesLayout === 'grid4'
      ? 'services-grid services-grid4'
      : visuals.servicesLayout === 'stacked'
        ? 'services-grid services-stacked'
        : 'services-grid services-grid2';

  const sectionHeadAlignClass =
    visuals.sectionAlign === 'center' ? 'section-head align-center' : 'section-head';
  const cardSurfaceClass = `card-style-${visuals.cardStyle}`;

  const filterBarMarkup =
    filterTabs.length > 1
      ? `<div class="filter-bar" role="group" aria-label="Filtrar portafolio por categoría">${filterTabs
          .map((tab, idx) => {
            const count =
              tab === 'Todo'
                ? config.portfolio.length
                : config.portfolio.filter((p) => p.category === tab).length;
            return `<button type="button" class="filter-btn${idx === 0 ? ' is-active' : ''}" data-filter="${escapeHtml(tab)}" aria-pressed="${idx === 0 ? 'true' : 'false'}">${escapeHtml(tab)} <span class="filter-count">${String(count).padStart(2, '0')}</span></button>`;
          })
          .join('')}</div>`
      : '';

  const portfolioCards = config.portfolio
    .map((photo, index) => {
      const spanClass =
        theme.gridStyle === 'asymmetric'
          ? photo.layout === 'wide' || index % 5 === 0
            ? ' card-wide'
            : photo.layout === 'tall'
              ? ' card-tall'
              : ''
          : '';
      const lqip = options.lqipBySrc?.[photo.imageUrl];
      const safeLqipStyle =
        lqip && lqip.startsWith('data:image/')
          ? `background-image:url('${escapeHtml(lqip)}');background-size:cover;background-position:${escapeHtml(photo.objectPosition || 'center')};`
          : '';
      const imgClasses = [
        'imag-lazy-img',
        photo.edition === 'monochrome' ? 'imag-mono' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const parsedVideo =
        photo.mediaType === 'video' ? parseVideoSource(photo.videoUrl) : null;
      const videoAttrs = parsedVideo
        ? parsedVideo.provider === 'direct' && parsedVideo.directUrl
          ? ` data-media-type="video" data-video-provider="direct" data-video-src="${escapeHtml(parsedVideo.directUrl)}"`
          : parsedVideo.embedUrl
            ? ` data-media-type="video" data-video-provider="${parsedVideo.provider}" data-video-src="${escapeHtml(parsedVideo.embedUrl)}"`
            : ''
        : ' data-media-type="photo"';
      const playOverlay = parsedVideo
        ? '<span class="play-badge" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><polygon points="8,5 19,12 8,19"></polygon></svg></span>'
        : '';
      const captionPrefix = parsedVideo ? 'Film · ' : '';

      return `
      <article class="card ${cardSurfaceClass}${spanClass}" data-category="${escapeHtml(photo.category)}"${videoAttrs} data-title="${escapeHtml(photo.title)}" data-meta="${escapeHtml(`${photo.category} · ${photo.location} · ${photo.year}`)}" data-img="${escapeHtml(photo.imageUrl)}" tabindex="0" role="button" aria-label="${escapeHtml(parsedVideo ? `Reproducir video ${photo.title}` : `Abrir fotografía ${photo.title}`)}">
        <div class="card-media">
          <img class="${imgClasses}" src="${escapeHtml(photo.imageUrl)}" alt="${escapeHtml(photo.title)}" loading="lazy" decoding="async"${mediaSettings.protectImages ? ' draggable="false"' : ''} style="object-position:${escapeHtml(photo.objectPosition || 'center')};${safeLqipStyle}" />
          ${playOverlay}
        </div>
        <div class="card-caption">
          <h3>${escapeHtml(photo.title)}</h3>
          <p>${captionPrefix}${escapeHtml(photo.category)} · ${escapeHtml(photo.location)} · ${escapeHtml(photo.year)}</p>
        </div>
      </article>`;
    })
    .join('\n');

  const reelsSectionMarkup = reelsSection.enabled
    ? `<section id="reels">
      <div class="container">
        <div class="reels-top">
          <div class="${sectionHeadAlignClass}">
            <p class="kicker">${escapeHtml(reelsSection.kicker)}</p>
            <h2>${escapeHtml(reelsSection.heading)}</h2>
            <p class="muted">${escapeHtml(reelsSection.description)}</p>
          </div>
          <div class="reels-arrows">
            <button type="button" class="arrow-btn" data-reels-nav="-1" aria-label="Reels anteriores">←</button>
            <button type="button" class="arrow-btn" data-reels-nav="1" aria-label="Siguientes reels">→</button>
          </div>
        </div>
        <div class="reels-track" id="imag-reels-track">
          ${reelsSection.items
            .map((reel) => {
              const parsed = parseVideoSource(reel.videoUrl);
              const videoAttr = parsed
                ? parsed.provider === 'direct' && parsed.directUrl
                  ? ` data-reel-provider="direct" data-reel-src="${escapeHtml(parsed.directUrl)}"`
                  : parsed.embedUrl
                    ? ` data-reel-provider="${parsed.provider}" data-reel-src="${escapeHtml(parsed.embedUrl)}"`
                    : ''
                : '';
              return `<article class="reel-card ${cardSurfaceClass}"${videoAttr} data-reel-title="${escapeHtml(reel.title)}" data-reel-poster="${escapeHtml(reel.posterUrl)}">
                <img class="imag-lazy-img" src="${escapeHtml(reel.posterUrl)}" alt="${escapeHtml(reel.title)}" loading="lazy" decoding="async"${mediaSettings.protectImages ? ' draggable="false"' : ''} />
                <div class="reel-scrim"></div>
                <button type="button" class="reel-play-btn" aria-label="Reproducir reel ${escapeHtml(reel.title)}"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><polygon points="8,5 19,12 8,19"></polygon></svg></button>
                <div class="reel-caption">
                  <h3>${escapeHtml(reel.title)}</h3>
                  <p>${escapeHtml(reel.category)}${reel.durationLabel ? ` · ${escapeHtml(reel.durationLabel)}` : ''}</p>
                </div>
              </article>`;
            })
            .join('\n')}
        </div>
      </div>
    </section>`
    : '';

  const beforeAfterMarkup = beforeAfterSection.enabled
    ? `<section id="antes-despues">
      <div class="container">
        <div class="${sectionHeadAlignClass}">
          <p class="kicker">${escapeHtml(beforeAfterSection.kicker)}</p>
          <h2>${escapeHtml(beforeAfterSection.heading)}</h2>
          <p class="muted">${escapeHtml(beforeAfterSection.description)}</p>
        </div>
        <div class="ba-frame" id="imag-ba-frame" style="--split:50%;">
          <img class="imag-lazy-img ba-img" src="${escapeHtml(beforeAfterSection.afterImageUrl)}" alt="${escapeHtml(beforeAfterSection.afterLabel)}" loading="lazy" decoding="async"${mediaSettings.protectImages ? ' draggable="false"' : ''} />
          <div class="ba-before-layer">
            <img class="imag-lazy-img ba-img" src="${escapeHtml(beforeAfterSection.beforeImageUrl)}" alt="${escapeHtml(beforeAfterSection.beforeLabel)}" loading="lazy" decoding="async"${mediaSettings.protectImages ? ' draggable="false"' : ''} />
          </div>
          <span class="ba-label ba-label-left">${escapeHtml(beforeAfterSection.beforeLabel)}</span>
          <span class="ba-label ba-label-right">${escapeHtml(beforeAfterSection.afterLabel)}</span>
          <div class="ba-divider" aria-hidden="true"><span class="ba-handle">⇄</span></div>
          <input class="ba-range" type="range" min="4" max="96" value="50" aria-label="Comparar antes y después" />
        </div>
        ${beforeAfterSection.caption ? `<p class="muted" style="margin-top:0.85rem;font-size:0.8rem">${escapeHtml(beforeAfterSection.caption)}</p>` : ''}
      </div>
    </section>`
    : '';

  const serviceCards = config.services
    .map((service) => {
      const waService = sanitizeSafeHref(
        buildWhatsAppUrl(config.whatsappNumber, service.whatsappMessage)
      );
      return `
      <article class="service-card ${cardSurfaceClass}">
        <span class="service-num">${escapeHtml(service.number)}</span>
        <h3>${escapeHtml(service.title)}</h3>
        <p>${escapeHtml(service.description)}</p>
        <p class="muted">${escapeHtml(service.detail)}</p>
        <a class="link-cta" href="${escapeHtml(waService)}" target="_blank" rel="noopener noreferrer">Consultar disponibilidad ↗</a>
      </article>`;
    })
    .join('\n');

  const heroVideoLayerMarkup = parsedHeroVideo
    ? parsedHeroVideo.provider === 'direct' && parsedHeroVideo.directUrl
      ? `<div class="hero-video-layer" data-hero-video-provider="direct" data-hero-video-src="${escapeHtml(parsedHeroVideo.directUrl)}" data-hero-poster="${escapeHtml(config.hero.imageUrl)}" data-hero-pos="${escapeHtml(heroPosition)}" aria-hidden="true"></div>`
      : parsedHeroVideo.backgroundEmbedUrl
        ? `<div class="hero-video-layer" data-hero-video-provider="${parsedHeroVideo.provider}" data-hero-video-src="${escapeHtml(parsedHeroVideo.backgroundEmbedUrl)}" data-hero-poster="${escapeHtml(config.hero.imageUrl)}" aria-hidden="true"></div>`
        : ''
    : '';

  const heroMarkup =
    theme.heroLayout === 'split'
      ? `<section id="inicio" class="hero hero-split">
      <div class="container hero-split-grid">
        <div class="hero-copy">
          <p class="kicker">${escapeHtml(config.hero.kicker)}</p>
          <h1>${escapeHtml(config.hero.title)}</h1>
          <p class="sub">${escapeHtml(config.hero.subtitle)}</p>
          <div class="actions">
            <a class="btn-primary" href="${escapeHtml(waMain)}" target="_blank" rel="noopener noreferrer">${escapeHtml(config.hero.primaryCtaLabel)}</a>
            <a class="btn-outline" href="#portafolio">${escapeHtml(config.hero.secondaryCtaLabel)}</a>
          </div>
          <p class="hero-loc">${escapeHtml(config.location)}</p>
        </div>
        <div class="hero-media">
          <img src="${escapeHtml(config.hero.imageUrl)}" alt="${escapeHtml(config.hero.imageAlt || config.hero.title)}" decoding="async"${mediaSettings.protectImages ? ' draggable="false"' : ''} style="object-position:${escapeHtml(heroPosition)};" />
          ${heroVideoLayerMarkup}
        </div>
      </div>
    </section>`
      : `<section id="inicio" class="hero hero-full ${theme.heroLayout === 'center' ? 'hero-center' : 'hero-left'}">
      ${heroVideoLayerMarkup}
      <div class="hero-full-scrim" aria-hidden="true"></div>
      <div class="container hero-full-content">
        <p class="kicker">${escapeHtml(config.hero.kicker)}</p>
        <h1>${escapeHtml(config.hero.title)}</h1>
        <p class="sub">${escapeHtml(config.hero.subtitle)}</p>
        <div class="actions">
          <a class="btn-primary" href="${escapeHtml(waMain)}" target="_blank" rel="noopener noreferrer">${escapeHtml(config.hero.primaryCtaLabel)}</a>
          <a class="btn-outline hero-btn-outline" href="#portafolio">${escapeHtml(config.hero.secondaryCtaLabel)}</a>
        </div>
      </div>
    </section>`;

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(config.studioName)} — ${escapeHtml(config.tagline)}</title>
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(config.studioName)} — ${escapeHtml(config.tagline)}" />
  <meta property="og:type" content="website" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400;0,500;1,400&family=Cinzel:wght@400;500&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&family=DM+Sans:wght@400;500&family=Playfair+Display:ital,wght@0,400;0,500;1,400&family=Plus+Jakarta+Sans:wght@300;400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: ${escapeHtml(theme.bg)};
      --surface: ${escapeHtml(theme.surface)};
      --text: ${escapeHtml(theme.text)};
      --muted: ${escapeHtml(theme.muted)};
      --accent: ${escapeHtml(theme.accent)};
      --accent-ink: ${escapeHtml(theme.accentInk)};
      --border: ${escapeHtml(theme.border)};
      --radius: ${radiusPx};
      --font-display: "${escapeHtml(theme.displayFont)}", Georgia, serif;
      --font-body: "${escapeHtml(theme.bodyFont)}", system-ui, sans-serif;
      --heading-weight: ${visuals.headingWeight};
      --heading-style: ${visuals.headingStyle};
      --heading-transform: ${visuals.headingTransform};
      --heading-tracking: ${visuals.headingTracking};
      --hero-title-size: ${visuals.heroTitleClamp};
      --section-title-size: ${visuals.sectionTitleSize};
      --card-shadow: ${visuals.cardShadow};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: var(--bg); color: var(--text); font-family: var(--font-body); line-height: 1.6; }
    h1, h2 { font-family: var(--font-display); font-weight: var(--heading-weight); font-style: var(--heading-style); text-transform: var(--heading-transform); letter-spacing: var(--heading-tracking); }
    h3, .brand { font-family: var(--font-display); font-weight: var(--heading-weight); }
    a { color: inherit; text-decoration: none; }
    header { position: sticky; top: 0; z-index: 20; background: var(--bg); border-bottom: 1px solid var(--border); padding: 1.1rem 2rem; display: flex; justify-content: space-between; align-items: center; }
    .brand { letter-spacing: 0.25em; font-size: 1.5rem; }
    nav { display: flex; gap: 1.75rem; font-size: 0.85rem; }
    .btn-primary { display: inline-block; background: var(--accent); color: var(--accent-ink); padding: 0.85rem 1.75rem; font-size: 0.78rem; letter-spacing: 0.14em; text-transform: uppercase; font-weight: 600; border-radius: var(--radius); }
    .btn-outline { display: inline-block; border: 1px solid var(--border); color: var(--text); padding: 0.85rem 1.75rem; font-size: 0.78rem; letter-spacing: 0.14em; text-transform: uppercase; border-radius: var(--radius); }
    .container { max-width: 1200px; margin: 0 auto; width: 100%; }
    .kicker { color: var(--accent); font-size: 0.75rem; letter-spacing: 0.24em; text-transform: uppercase; margin-bottom: 1rem; }
    .hero-full { min-height: 92vh; position: relative; overflow: hidden; display: flex; align-items: center; padding: 5rem 2rem; background-size: cover; background-position: ${escapeHtml(heroPosition)}; background-image: ${heroOverlayBg}, url('${escapeHtml(config.hero.imageUrl)}'); color: ${heroOverlayTextColor}; }
    .hero-full-scrim { position: absolute; inset: 0; z-index: 1; background: ${heroOverlayBg}; pointer-events: none; }
    .hero-full-content { position: relative; z-index: 2; }
    .hero-video-layer { position: absolute; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
    .hero-video-layer video { width: 100%; height: 100%; object-fit: cover; display: block; opacity: 0; transition: opacity 0.7s ease; }
    .hero-video-layer video.is-ready, .hero-video-layer iframe.is-ready { opacity: 1; }
    .hero-video-layer iframe { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); min-width: 100%; min-height: 100%; width: 177.78vh; height: 56.25vw; border: 0; opacity: 0; transition: opacity 0.7s ease; pointer-events: none; }
    .hero-full.hero-center { text-align: center; }
    .hero-full.hero-center h1, .hero-full.hero-center p.sub { margin-left: auto; margin-right: auto; }
    .hero-full.hero-center .actions { justify-content: center; }
    .hero-btn-outline { border-color: ${isLightOverlayHero ? 'var(--border)' : 'rgba(245,245,240,0.35)'}; color: ${heroOverlayTextColor}; }
    .hero-split { min-height: 88vh; display: flex; align-items: center; padding: 4.5rem 2rem; background: var(--bg); color: var(--text); border-top: none; }
    .hero-split-grid { display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 3rem; align-items: center; }
    .hero-media { position: relative; overflow: hidden; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); box-shadow: var(--card-shadow); }
    .hero-media img { width: 100%; height: 640px; object-fit: cover; display: block; }
    .hero-loc { margin-top: 2.25rem; font-size: 0.72rem; letter-spacing: 0.2em; text-transform: uppercase; color: var(--muted); }
    .hero h1 { font-size: var(--hero-title-size); line-height: 1.08; max-width: 44rem; }
    .hero p.sub { margin-top: 1.25rem; max-width: 36rem; opacity: 0.86; }
    .actions { margin-top: 2rem; display: flex; gap: 1rem; flex-wrap: wrap; }
    section { padding: 5.5rem 2rem; border-top: 1px solid var(--border); }
    .section-head h2 { font-size: var(--section-title-size); line-height: 1.12; }
    .section-head.align-center { text-align: center; margin-left: auto; margin-right: auto; max-width: 44rem; }
    .filter-bar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 2rem; padding-bottom: 0.6rem; border-bottom: 1px solid var(--border); }
    .filter-btn { background: transparent; border: 1px solid transparent; color: var(--muted); padding: 0.5rem 0.95rem; font-size: 0.78rem; letter-spacing: 0.08em; cursor: pointer; border-radius: var(--radius); transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease; }
    .filter-btn:hover { color: var(--text); }
    .filter-btn.is-active { background: var(--surface); border-color: var(--accent); color: var(--text); }
    .filter-count { margin-left: 0.4rem; opacity: 0.75; font-size: 0.72rem; font-variant-numeric: tabular-nums; color: var(--accent); }
    .portfolio-grid { display: grid; gap: 1.5rem; margin-top: 2.25rem; }
    .grid-columns3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .grid-editorial2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .grid-asymmetric { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .grid-asymmetric .card-wide { grid-column: span 2; }
    .grid-asymmetric .card-tall img { height: 430px; }
    .services-grid { display: grid; gap: 1.5rem; margin-top: 2.5rem; }
    .services-grid2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .services-grid4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .services-stacked { grid-template-columns: 1fr; max-width: 820px; }
    .card { position: relative; border: 1px solid var(--border); overflow: hidden; border-radius: var(--radius); background: var(--surface); cursor: pointer; transition: opacity 0.25s ease, transform 0.25s ease, border-color 0.25s ease; }
    .card:hover { border-color: var(--accent); }
    .card.is-hidden { display: none; }
    .card-media { position: relative; overflow: hidden; }
    .card img { width: 100%; height: 360px; object-fit: cover; display: block; }
    .play-badge { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 62px; height: 62px; border-radius: 999px; background: rgba(10,10,10,0.75); border: 1px solid var(--accent); color: #F5F5F0; display: inline-flex; align-items: center; justify-content: center; transition: transform 0.2s ease, background 0.2s ease, color 0.2s ease; }
    .card:hover .play-badge { transform: translate(-50%, -50%) scale(1.06); background: var(--accent); color: var(--accent-ink); }
    .imag-lazy-img { opacity: 0.78; filter: blur(8px); transition: opacity 0.45s ease, filter 0.45s ease; }
    .imag-lazy-img.is-loaded { opacity: 1; filter: none; }
    .imag-lazy-img.imag-mono { filter: grayscale(1) contrast(1.08) blur(8px); }
    .imag-lazy-img.imag-mono.is-loaded { filter: grayscale(1) contrast(1.08); }
    ${mediaSettings.protectImages ? 'img { -webkit-user-drag: none; user-select: none; -webkit-touch-callout: none; }' : ''}
    .card-caption { padding: 1.25rem; }
    .card-caption p { color: var(--muted); font-size: 0.8rem; margin-top: 0.25rem; }
    .reels-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 1.5rem; flex-wrap: wrap; }
    .reels-arrows { display: flex; gap: 0.5rem; }
    .arrow-btn { width: 42px; height: 42px; border: 1px solid var(--border); background: transparent; color: var(--text); cursor: pointer; border-radius: var(--radius); font-size: 1rem; }
    .arrow-btn:hover { border-color: var(--accent); color: var(--accent); }
    .reels-track { display: flex; gap: 1.25rem; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; margin-top: 2.25rem; padding-bottom: 0.75rem; }
    .reel-card { position: relative; flex: 0 0 270px; aspect-ratio: 9 / 16; scroll-snap-align: start; border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; background: var(--surface); }
    .reel-card img, .reel-card video, .reel-card iframe { width: 100%; height: 100%; object-fit: cover; border: 0; display: block; }
    .reel-scrim { position: absolute; inset: 0; background: linear-gradient(to top, rgba(10,10,10,0.92), rgba(10,10,10,0.2) 55%, transparent); pointer-events: none; }
    .reel-play-btn { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 58px; height: 58px; border-radius: 999px; background: rgba(10,10,10,0.75); border: 1px solid var(--accent); color: #F5F5F0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
    .reel-play-btn:hover { background: var(--accent); color: var(--accent-ink); }
    .reel-caption { position: absolute; left: 0; right: 0; bottom: 0; padding: 1.25rem; pointer-events: none; color: #F5F5F0; }
    .reel-caption p { font-size: 0.78rem; color: #D4D4D8; margin-top: 0.25rem; }
    .ba-frame { position: relative; margin-top: 2.25rem; width: 100%; aspect-ratio: 16 / 10; max-height: 620px; overflow: hidden; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); user-select: none; touch-action: none; }
    .ba-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; }
    .ba-before-layer { position: absolute; inset: 0; clip-path: inset(0 calc(100% - var(--split)) 0 0); pointer-events: none; }
    .ba-label { position: absolute; top: 1rem; z-index: 3; padding: 0.35rem 0.75rem; background: rgba(10,10,10,0.75); font-size: 0.7rem; letter-spacing: 0.14em; text-transform: uppercase; color: #F5F5F0; pointer-events: none; }
    .ba-label-left { left: 1rem; }
    .ba-label-right { right: 1rem; color: var(--accent); }
    .ba-divider { position: absolute; top: 0; bottom: 0; left: var(--split); transform: translateX(-50%); width: 1px; background: rgba(245,245,240,0.88); z-index: 4; display: flex; align-items: center; justify-content: center; pointer-events: none; }
    .ba-handle { width: 42px; height: 42px; border-radius: 999px; background: rgba(10,10,10,0.88); border: 1px solid var(--accent); color: #F5F5F0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.95rem; }
    .ba-range { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: ew-resize; z-index: 5; }
    .imag-lightbox { position: fixed; inset: 0; z-index: 60; background: rgba(10,10,10,0.95); display: none; flex-direction: column; align-items: center; justify-content: center; padding: 1.5rem; }
    .imag-lightbox.is-open { display: flex; }
    .imag-lightbox-close { position: absolute; top: 1.25rem; right: 1.25rem; width: 44px; height: 44px; border: 1px solid #333; background: #0A0A0A; color: #F5F5F0; font-size: 1.25rem; cursor: pointer; }
    .imag-lightbox-stage { width: 100%; max-width: 960px; display: flex; align-items: center; justify-content: center; }
    .imag-lightbox-stage img { max-height: 75vh; max-width: 100%; border: 1px solid #262626; }
    .imag-lightbox-video { width: 100%; aspect-ratio: 16 / 9; border: 1px solid #262626; background: #000; overflow: hidden; }
    .imag-lightbox-video iframe, .imag-lightbox-video video { width: 100%; height: 100%; border: 0; display: block; }
    .imag-lightbox-meta { margin-top: 1rem; text-align: center; color: #F5F5F0; }
    .imag-lightbox-meta p { color: #A1A1AA; font-size: 0.82rem; margin-top: 0.25rem; }
    .service-card { background: var(--surface); border: 1px solid var(--border); padding: 2rem; border-radius: var(--radius); }
    .card-style-elevated { box-shadow: var(--card-shadow); }
    .card-style-framed { box-shadow: var(--card-shadow); }
    .card-style-minimal { background: transparent; border: none; border-top: 1px solid var(--border); border-radius: 0; }
    .service-num { color: var(--accent); font-family: var(--font-display); font-size: 1.25rem; display: block; margin-bottom: 0.75rem; }
    .service-card h3 { font-size: 1.65rem; margin-bottom: 0.75rem; }
    .muted { color: var(--muted); font-size: 0.9rem; margin-top: 0.5rem; }
    .link-cta { display: inline-block; margin-top: 1.5rem; color: var(--accent); font-size: 0.78rem; letter-spacing: 0.12em; text-transform: uppercase; }
    .invitations-box { background: var(--surface); border: 1px solid var(--accent); padding: 3rem; border-radius: var(--radius); box-shadow: var(--card-shadow); }
    .invitations-box h2 { font-size: var(--section-title-size); line-height: 1.12; }
    footer { padding: 5rem 2rem 3rem; border-top: 1px solid var(--border); text-align: center; }
    footer h2 { font-size: var(--section-title-size); max-width: 42rem; margin: 0 auto; line-height: 1.12; }
    .footer-socials { margin-top: 2rem; display: flex; justify-content: center; gap: 1.5rem; flex-wrap: wrap; font-size: 0.78rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); }
    .footer-socials a:hover { color: var(--accent); }
    .footer-bottom { margin-top: 3rem; padding-top: 1.5rem; border-top: 1px solid var(--border); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 1rem; font-size: 0.8rem; color: var(--muted); }
    .floating-wa { position: fixed; right: 1.25rem; bottom: 1.25rem; z-index: 40; display: inline-flex; align-items: center; gap: 0.5rem; background: var(--accent); color: var(--accent-ink); padding: 0.75rem 1.15rem; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; border-radius: var(--radius); box-shadow: 0 10px 30px rgba(0,0,0,0.4); }
    @media (max-width: 1024px) {
      .services-grid4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .grid-columns3, .grid-asymmetric { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .grid-asymmetric .card-wide { grid-column: span 2; }
    }
    @media (max-width: 720px) {
      header { padding: 1rem 1.25rem; }
      nav { display: none; }
      .hero-full, .hero-split { padding: 4rem 1.25rem; }
      .hero-split-grid { grid-template-columns: 1fr; }
      .hero-media img { height: 380px; }
      section { padding: 4rem 1.25rem; }
      .grid-columns3, .grid-editorial2, .grid-asymmetric, .services-grid2, .services-grid4 { grid-template-columns: 1fr; }
      .grid-asymmetric .card-wide { grid-column: span 1; }
      .reel-card { flex: 0 0 76vw; }
    }
  </style>
</head>
<body data-template-id="${escapeHtml(doc.templateId)}">
  <header>
    <a class="brand" href="#inicio">${escapeHtml(config.studioName)}</a>
    <nav>
      ${sections.portfolio ? '<a href="#portafolio">Portafolio</a>' : ''}
      ${reelsSection.enabled ? '<a href="#reels">Reels</a>' : ''}
      ${sections.services ? '<a href="#servicios">Servicios</a>' : ''}
      ${sections.invitations ? '<a href="#invitaciones">Invitaciones Digitales</a>' : ''}
      <a href="#contacto">Contacto</a>
    </nav>
    <a class="btn-outline" href="${escapeHtml(waMain)}" target="_blank" rel="noopener noreferrer">Cotizar fecha</a>
  </header>
  <main>
    ${heroMarkup}
    ${
      sections.portfolio
        ? `<section id="portafolio"><div class="container"><div class="${sectionHeadAlignClass}"><p class="kicker">${escapeHtml(config.portfolioSection.kicker)}</p><h2>${escapeHtml(config.portfolioSection.heading)}</h2><p class="muted">${escapeHtml(config.portfolioSection.description)}</p></div>${filterBarMarkup}<div class="${portfolioGridClass}">${portfolioCards}</div></div></section>`
        : ''
    }
    ${reelsSectionMarkup}
    ${beforeAfterMarkup}
    ${
      sections.services
        ? `<section id="servicios"><div class="container"><div class="${sectionHeadAlignClass}"><p class="kicker">${escapeHtml(config.servicesSection.kicker)}</p><h2>${escapeHtml(config.servicesSection.heading)}</h2><p class="muted">${escapeHtml(config.servicesSection.description)}</p></div><div class="${servicesGridClass}">${serviceCards}</div></div></section>`
        : ''
    }
    ${
      sections.invitations
        ? `<section id="invitaciones"><div class="container invitations-box"><p class="kicker">${escapeHtml(config.digitalInvitations.kicker)}</p><h2>${escapeHtml(config.digitalInvitations.heading)}</h2><p class="muted">${escapeHtml(config.digitalInvitations.description)}</p><div class="actions"><a class="btn-primary" href="${escapeHtml(demoHref)}" target="_blank" rel="noopener noreferrer">Ver ejemplo en vivo</a><a class="btn-outline" href="${escapeHtml(waInv)}" target="_blank" rel="noopener noreferrer">Pedir mi invitación</a></div></div></section>`
        : ''
    }
  </main>
  <div id="imag-lightbox" class="imag-lightbox" role="dialog" aria-modal="true" aria-label="Visor editorial">
    <button type="button" class="imag-lightbox-close" aria-label="Cerrar visor">✕</button>
    <div class="imag-lightbox-stage" id="imag-lightbox-stage"></div>
    <div class="imag-lightbox-meta">
      <h3 id="imag-lightbox-title"></h3>
      <p id="imag-lightbox-desc"></p>
    </div>
  </div>
  <footer id="contacto">
    <div class="container">
      <p class="kicker">${escapeHtml(config.contactSection.kicker)}</p>
      <h2>${escapeHtml(config.contactSection.heading)}</h2>
      <p class="muted" style="margin-top:1rem">${escapeHtml(config.contactSection.description)}</p>
      <div class="actions" style="justify-content:center">
        <a class="btn-primary" href="${escapeHtml(waMain)}" target="_blank" rel="noopener noreferrer">${escapeHtml(config.contactSection.ctaLabel)}</a>
      </div>
      <div class="footer-socials">
        ${config.social.instagram ? `<a href="${escapeHtml(sanitizeSafeHref(config.social.instagram))}" target="_blank" rel="noopener noreferrer">Instagram</a>` : ''}
        ${config.social.facebook ? `<a href="${escapeHtml(sanitizeSafeHref(config.social.facebook))}" target="_blank" rel="noopener noreferrer">Facebook</a>` : ''}
        ${config.email ? `<a href="${escapeHtml(sanitizeSafeHref(`mailto:${config.email}`))}">${escapeHtml(config.email)}</a>` : ''}
      </div>
      <div class="footer-bottom">
        <span>© 2026 ${escapeHtml(config.studioName)}. Todos los derechos reservados.</span>
        <span>${escapeHtml(config.location)}</span>
      </div>
    </div>
  </footer>
  ${
    sections.floatingWhatsApp
      ? `<a class="floating-wa" href="${escapeHtml(waMain)}" target="_blank" rel="noopener noreferrer" aria-label="Cotizar por WhatsApp">WhatsApp ↗</a>`
      : ''
  }
  <script>
    (function(){
      var imgs = document.querySelectorAll('img.imag-lazy-img');
      imgs.forEach(function(img){
        if (img.complete && img.naturalWidth > 0) {
          img.classList.add('is-loaded');
        } else {
          img.addEventListener('load', function(){ img.classList.add('is-loaded'); }, { once: true });
          img.addEventListener('error', function(){ img.classList.add('is-loaded'); }, { once: true });
        }
      });

      var heroVideoLayer = document.querySelector('.hero-video-layer');
      if (heroVideoLayer) {
        var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        var saveData = Boolean(conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g'));
        var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!saveData && !reduceMotion) {
          var provider = heroVideoLayer.getAttribute('data-hero-video-provider');
          var src = heroVideoLayer.getAttribute('data-hero-video-src') || '';
          var poster = heroVideoLayer.getAttribute('data-hero-poster') || '';
          var pos = heroVideoLayer.getAttribute('data-hero-pos') || 'center';
          if (provider === 'direct' && src) {
            var v = document.createElement('video');
            v.src = src;
            if (poster) v.poster = poster;
            v.autoplay = true;
            v.muted = true;
            v.loop = true;
            v.playsInline = true;
            v.setAttribute('playsinline', '');
            v.setAttribute('muted', '');
            v.style.objectPosition = pos;
            v.addEventListener('canplay', function(){ v.classList.add('is-ready'); }, { once: true });
            heroVideoLayer.appendChild(v);
          } else if ((provider === 'youtube' || provider === 'vimeo') && src) {
            var f = document.createElement('iframe');
            f.src = src;
            f.title = 'Video de fondo editorial';
            f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
            f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            f.tabIndex = -1;
            f.addEventListener('load', function(){ f.classList.add('is-ready'); }, { once: true });
            heroVideoLayer.appendChild(f);
          }
        }
      }

      var filterBtns = document.querySelectorAll('.filter-btn');
      var portfolioCards = document.querySelectorAll('#portafolio .card');
      filterBtns.forEach(function(btn){
        btn.addEventListener('click', function(){
          var selected = btn.getAttribute('data-filter') || 'Todo';
          filterBtns.forEach(function(b){
            var active = b === btn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          portfolioCards.forEach(function(card){
            var cat = card.getAttribute('data-category') || '';
            var match = selected === 'Todo' || cat === selected;
            card.classList.toggle('is-hidden', !match);
          });
        });
      });

      var lightbox = document.getElementById('imag-lightbox');
      var lbStage = document.getElementById('imag-lightbox-stage');
      var lbTitle = document.getElementById('imag-lightbox-title');
      var lbDesc = document.getElementById('imag-lightbox-desc');
      var closeLightbox = function(){
        if (!lightbox || !lbStage) return;
        lightbox.classList.remove('is-open');
        lbStage.textContent = '';
      };
      if (lightbox && lbStage) {
        var closeBtn = lightbox.querySelector('.imag-lightbox-close');
        if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
        lightbox.addEventListener('click', function(e){ if (e.target === lightbox) closeLightbox(); });
        document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeLightbox(); });
        portfolioCards.forEach(function(card){
          var openCard = function(){
            lbStage.textContent = '';
            var title = card.getAttribute('data-title') || '';
            var meta = card.getAttribute('data-meta') || '';
            var mediaType = card.getAttribute('data-media-type') || 'photo';
            var videoProvider = card.getAttribute('data-video-provider') || '';
            var videoSrc = card.getAttribute('data-video-src') || '';
            var imgUrl = card.getAttribute('data-img') || '';
            if (lbTitle) lbTitle.textContent = title;
            if (lbDesc) lbDesc.textContent = meta;
            if (mediaType === 'video' && videoSrc) {
              var wrap = document.createElement('div');
              wrap.className = 'imag-lightbox-video';
              if (videoProvider === 'direct') {
                var vid = document.createElement('video');
                vid.src = videoSrc;
                vid.poster = imgUrl;
                vid.controls = true;
                vid.autoplay = true;
                vid.playsInline = true;
                wrap.appendChild(vid);
              } else {
                var iframe = document.createElement('iframe');
                iframe.src = videoSrc;
                iframe.title = title;
                iframe.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; encrypted-media');
                iframe.setAttribute('allowfullscreen', '');
                iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
                wrap.appendChild(iframe);
              }
              lbStage.appendChild(wrap);
            } else if (imgUrl) {
              var im = document.createElement('img');
              im.src = imgUrl;
              im.alt = title;
              lbStage.appendChild(im);
            }
            lightbox.classList.add('is-open');
          };
          card.addEventListener('click', openCard);
          card.addEventListener('keydown', function(e){
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(); }
          });
        });
      }

      var reelsTrack = document.getElementById('imag-reels-track');
      document.querySelectorAll('[data-reels-nav]').forEach(function(btn){
        btn.addEventListener('click', function(){
          if (!reelsTrack) return;
          var dir = Number(btn.getAttribute('data-reels-nav') || 1);
          reelsTrack.scrollBy({ left: dir * 300, behavior: 'smooth' });
        });
      });
      document.querySelectorAll('.reel-card').forEach(function(card){
        var playBtn = card.querySelector('.reel-play-btn');
        if (!playBtn) return;
        playBtn.addEventListener('click', function(){
          var provider = card.getAttribute('data-reel-provider') || '';
          var src = card.getAttribute('data-reel-src') || '';
          var poster = card.getAttribute('data-reel-poster') || '';
          var title = card.getAttribute('data-reel-title') || 'Reel';
          if (!provider || !src) return;
          card.textContent = '';
          if (provider === 'direct') {
            var v = document.createElement('video');
            v.src = src;
            if (poster) v.poster = poster;
            v.controls = true;
            v.autoplay = true;
            v.loop = true;
            v.playsInline = true;
            card.appendChild(v);
          } else {
            var f = document.createElement('iframe');
            f.src = src;
            f.title = title;
            f.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; encrypted-media');
            f.setAttribute('allowfullscreen', '');
            f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            card.appendChild(f);
          }
        });
      });

      var baFrame = document.getElementById('imag-ba-frame');
      if (baFrame) {
        var baRange = baFrame.querySelector('.ba-range');
        if (baRange) {
          var updateSplit = function(){ baFrame.style.setProperty('--split', baRange.value + '%'); };
          baRange.addEventListener('input', updateSplit);
          baRange.addEventListener('change', updateSplit);
        }
      }${
        mediaSettings.protectImages
          ? `
      document.addEventListener('contextmenu', function(e){
        if (e.target && e.target.tagName === 'IMG') { e.preventDefault(); }
      });
      document.addEventListener('dragstart', function(e){
        if (e.target && e.target.tagName === 'IMG') { e.preventDefault(); }
      });`
          : ''
      }
    })();
  </script>
</body>
</html>`;
}
