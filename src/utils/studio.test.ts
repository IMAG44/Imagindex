import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppUrl,
  filterPortfolioItems,
  formatEditorialCounter,
  getNextLightboxIndex,
  getPrevLightboxIndex,
} from './studio';
import type { PortfolioPhoto } from '../types/site';

const SAMPLE_PHOTOS: PortfolioPhoto[] = [
  {
    id: '1',
    title: 'Sofía & Alejandro',
    category: 'Bodas',
    location: 'Jalisco',
    year: '2026',
    imageUrl: '/photo1.jpg',
    layout: 'wide',
  },
  {
    id: '2',
    title: 'Isabella — XV Años',
    category: 'XV Años',
    location: 'Guadalajara',
    year: '2026',
    imageUrl: '/photo2.jpg',
    layout: 'tall',
  },
  {
    id: '3',
    title: 'Estudio Luz Natural',
    category: 'Editorial',
    location: 'Zapopan',
    year: '2026',
    imageUrl: '/photo3.jpg',
    layout: 'standard',
  },
  {
    id: '4',
    title: 'Valeria & Mateo',
    category: 'Bodas',
    location: 'Tequila',
    year: '2025',
    imageUrl: '/photo4.jpg',
    layout: 'standard',
  },
];

test('buildWhatsAppUrl strips formatting characters and encodes Spanish messages', () => {
  const url = buildWhatsAppUrl(
    '+52 33 1234-5678',
    'Hola IMAG, quiero cotizar mi boda en Jalisco.'
  );
  assert.equal(
    url,
    'https://wa.me/523312345678?text=Hola%20IMAG%2C%20quiero%20cotizar%20mi%20boda%20en%20Jalisco.'
  );
});

test('buildWhatsAppUrl omits query parameter when message is empty', () => {
  assert.equal(buildWhatsAppUrl('+52 (33) 0000 1111', '   '), 'https://wa.me/523300001111');
});

test('filterPortfolioItems returns all items for Todo and exact category subsets otherwise', () => {
  assert.equal(filterPortfolioItems(SAMPLE_PHOTOS, 'Todo').length, 4);
  const bodas = filterPortfolioItems(SAMPLE_PHOTOS, 'Bodas');
  assert.equal(bodas.length, 2);
  assert.deepEqual(
    bodas.map((p) => p.id),
    ['1', '4']
  );
  const xv = filterPortfolioItems(SAMPLE_PHOTOS, 'XV Años');
  assert.equal(xv.length, 1);
  assert.equal(xv[0].id, '2');
  const editorial = filterPortfolioItems(SAMPLE_PHOTOS, 'Editorial');
  assert.equal(editorial.length, 1);
  assert.equal(editorial[0].id, '3');
});

test('lightbox navigation wraps forward and backward safely', () => {
  assert.equal(getNextLightboxIndex(0, 9), 1);
  assert.equal(getNextLightboxIndex(8, 9), 0);
  assert.equal(getPrevLightboxIndex(0, 9), 8);
  assert.equal(getPrevLightboxIndex(3, 9), 2);
  assert.equal(getNextLightboxIndex(0, 0), -1);
  assert.equal(getPrevLightboxIndex(0, 0), -1);
});

test('formatEditorialCounter zero-pads indices accurately', () => {
  assert.equal(formatEditorialCounter(0, 9), '01 / 09');
  assert.equal(formatEditorialCounter(8, 9), '09 / 09');
  assert.equal(formatEditorialCounter(0, 12), '01 / 12');
  assert.equal(formatEditorialCounter(0, 0), '00 / 00');
});
