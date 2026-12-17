import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidActiveTemplateState,
  isValidEditorDocument,
  isValidSiteConfig,
  parseStoredDefaultRecord,
  pickNewestDefaultRecord,
} from './defaultTemplateStorage';
import { DEFAULT_SITE_CONFIG, DEFAULT_THEME } from '../data/templates';
import type { EditorDocument } from '../types/site';

function makeDoc(title: string): EditorDocument {
  const config = structuredClone(DEFAULT_SITE_CONFIG);
  config.hero.title = title;
  return {
    templateId: 'imag-001',
    templateName: 'IMAG Editorial Clásico',
    config,
    theme: { ...DEFAULT_THEME },
    sections: {
      portfolio: true,
      services: true,
      invitations: true,
      floatingWhatsApp: true,
    },
  };
}

test('isValidEditorDocument accepts valid IMAG documents and rejects malformed values', () => {
  assert.equal(isValidEditorDocument(makeDoc('Mi portada')), true);
  assert.equal(isValidEditorDocument(null), false);
  assert.equal(isValidEditorDocument({ templateId: 'x' }), false);
});

test('isValidSiteConfig and isValidActiveTemplateState validate separated storage payloads', () => {
  assert.equal(isValidSiteConfig(DEFAULT_SITE_CONFIG), true);
  assert.equal(isValidSiteConfig(null), false);
  assert.equal(isValidSiteConfig({ studioName: 'IMAG' }), false);

  assert.equal(
    isValidActiveTemplateState({
      activeTemplateId: 'imag-004',
      templateName: 'IMAG Blanco Marfil',
      theme: { ...DEFAULT_THEME },
      sections: {
        portfolio: true,
        services: true,
        invitations: true,
        floatingWhatsApp: true,
      },
    }),
    true
  );
  assert.equal(isValidActiveTemplateState({ activeTemplateId: 'imag-004' }), false);
});

test('parseStoredDefaultRecord handles wrapped records and bare documents', () => {
  const doc = makeDoc('Predeterminada personalizada');
  const wrapped = parseStoredDefaultRecord({
    document: doc,
    savedAt: '2026-12-10T20:00:00.000Z',
  });
  assert.ok(wrapped);
  assert.equal(wrapped.document.config.hero.title, 'Predeterminada personalizada');
  assert.equal(wrapped.savedAt, '2026-12-10T20:00:00.000Z');

  const bare = parseStoredDefaultRecord(doc);
  assert.ok(bare);
  assert.equal(bare.document.config.hero.title, 'Predeterminada personalizada');
  assert.equal(parseStoredDefaultRecord({ invalid: true }), null);
});

test('pickNewestDefaultRecord always chooses the most recently saved default template', () => {
  const older = {
    document: makeDoc('Versión 1'),
    savedAt: '2026-12-10T18:00:00.000Z',
  };
  const newer = {
    document: makeDoc('Versión 2'),
    savedAt: '2026-12-10T20:30:00.000Z',
  };

  assert.equal(pickNewestDefaultRecord(older, newer)?.document.config.hero.title, 'Versión 2');
  assert.equal(pickNewestDefaultRecord(newer, older)?.document.config.hero.title, 'Versión 2');
  assert.equal(pickNewestDefaultRecord(null, older)?.document.config.hero.title, 'Versión 1');
});
