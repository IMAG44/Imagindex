import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SITE_CONFIG, DEFAULT_THEME, IMAG_TEMPLATES } from '../data/templates';
import {
  applyTemplateDesignOnly,
  composeEditorDocument,
  resolveThemeVisuals,
  splitEditorDocument,
} from './templateSeparation';
import type { ActiveTemplateState, SiteConfig } from '../types/site';

test('applyTemplateDesignOnly never overwrites user photos, texts, contact info, or links', () => {
  const customContent: SiteConfig = {
    ...structuredClone(DEFAULT_SITE_CONFIG),
    studioName: 'IMAG Boutique Studio',
    whatsappNumber: '523399887766',
    whatsappDefaultMessage: 'Hola, quiero cotizar mi boda en Tapalpa.',
    email: 'contacto@imag-custom.mx',
    location: 'Guadalajara & Los Ángeles',
    social: {
      instagram: 'https://instagram.com/imag.custom',
      facebook: 'https://facebook.com/imag.custom',
    },
    digitalInvitations: {
      ...structuredClone(DEFAULT_SITE_CONFIG.digitalInvitations),
      demoUrl: 'https://eventos.imag.com.mx/mi-demo',
      heading: 'Invitaciones personalizadas IMAG',
    },
    hero: {
      ...structuredClone(DEFAULT_SITE_CONFIG.hero),
      title: 'Mi Título Personalizado — Otoño 2026',
      subtitle: 'Subtítulo editado por el usuario.',
      imageUrl: 'data:image/jpeg;base64,/9j/CUSTOM_HERO_DATA',
    },
    portfolio: [
      {
        ...DEFAULT_SITE_CONFIG.portfolio[0],
        id: 'user-photo-1',
        title: 'Boda Ana & Luis',
        imageUrl: 'data:image/jpeg;base64,/9j/CUSTOM_PORTFOLIO_1',
      },
    ],
  };

  let templateState: ActiveTemplateState = {
    activeTemplateId: IMAG_TEMPLATES[0].id,
    templateName: IMAG_TEMPLATES[0].name,
    theme: { ...IMAG_TEMPLATES[0].theme },
    sections: {
      portfolio: true,
      services: true,
      invitations: false,
      floatingWhatsApp: true,
    },
  };

  // Switch across 5 very different templates (light, dark, split, center, monochrome)
  for (const idx of [3, 4, 6, 15, 99, 0]) {
    const target = IMAG_TEMPLATES[idx];
    const next = applyTemplateDesignOnly(customContent, templateState, target);

    // Content must remain 100% identical
    assert.deepEqual(next.siteContent, customContent);
    assert.equal(next.siteContent.hero.imageUrl, 'data:image/jpeg;base64,/9j/CUSTOM_HERO_DATA');
    assert.equal(next.siteContent.hero.title, 'Mi Título Personalizado — Otoño 2026');
    assert.equal(next.siteContent.portfolio.length, 1);
    assert.equal(
      next.siteContent.portfolio[0].imageUrl,
      'data:image/jpeg;base64,/9j/CUSTOM_PORTFOLIO_1'
    );
    assert.equal(next.siteContent.whatsappNumber, '523399887766');
    assert.equal(next.siteContent.digitalInvitations.demoUrl, 'https://eventos.imag.com.mx/mi-demo');

    // Only design/template metadata & theme update (section visibility preserved)
    assert.equal(next.templateState.activeTemplateId, target.id);
    assert.equal(next.templateState.templateName, target.name);
    assert.deepEqual(next.templateState.theme, target.theme);
    assert.equal(next.templateState.sections.invitations, false);

    templateState = next.templateState;
  }
});

test('resolveThemeVisuals provides valid typography, layout, and card tokens for all 100 templates', () => {
  for (const template of IMAG_TEMPLATES) {
    const visuals = resolveThemeVisuals(template.theme);
    assert.ok(['300', '400', '500', '600'].includes(visuals.headingWeight));
    assert.ok(['normal', 'italic'].includes(visuals.headingStyle));
    assert.ok(['none', 'uppercase'].includes(visuals.headingTransform));
    assert.ok(['left', 'center'].includes(visuals.sectionAlign));
    assert.ok(['bordered', 'elevated', 'minimal', 'framed'].includes(visuals.cardStyle));
    assert.ok(['grid2', 'grid4', 'stacked'].includes(visuals.servicesLayout));
    assert.ok(visuals.heroTitleClamp.startsWith('clamp('));
  }

  // Legacy theme without optional fields resolves cleanly to editorial defaults
  const legacyVisuals = resolveThemeVisuals({ ...DEFAULT_THEME });
  assert.equal(legacyVisuals.headingStyle, 'normal');
  assert.equal(legacyVisuals.sectionAlign, 'left');
});

test('composeEditorDocument and splitEditorDocument round-trip cleanly', () => {
  const doc = composeEditorDocument(DEFAULT_SITE_CONFIG, {
    activeTemplateId: IMAG_TEMPLATES[3].id,
    templateName: IMAG_TEMPLATES[3].name,
    theme: IMAG_TEMPLATES[3].theme,
    sections: IMAG_TEMPLATES[3].sections,
  });
  const split = splitEditorDocument(doc);
  assert.equal(split.templateState.activeTemplateId, IMAG_TEMPLATES[3].id);
  assert.deepEqual(split.siteContent, DEFAULT_SITE_CONFIG);
  assert.deepEqual(split.templateState.theme, IMAG_TEMPLATES[3].theme);
});
