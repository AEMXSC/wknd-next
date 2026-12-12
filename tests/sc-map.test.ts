// Run with: npm test (node --test; Node strips the TypeScript types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  textToHtml, toAdventures, toAlerts, toHeroSet, toPersonas, type ScRecord,
} from '../src/lib/sc-map.ts';

const rec = (path: string, data: Record<string, unknown>): ScRecord => ({ path, metadata: {}, data });

test('hero: the record without a persona is master, the rest are keyed variations', () => {
  const set = toHeroSet([
    rec('/wknd-next/hero/maya-surfer', { persona: 'maya-surfer', title: 'Swell' }),
    rec('/wknd-next/hero/default', { title: 'Default', image: 'https://x/a.jpg' }),
  ]);
  assert.ok(set);
  assert.equal(set.master.title, 'Default');
  assert.equal(set.master.variation, 'master');
  assert.equal(set.master.image, 'https://x/a.jpg');
  assert.deepEqual(Object.keys(set.variations), ['maya-surfer']);
  assert.equal(set.variations['maya-surfer'].title, 'Swell');
});

test('hero: no records means no hero', () => {
  assert.equal(toHeroSet([]), null);
});

test('long text is escaped and split into paragraphs', () => {
  assert.equal(textToHtml('a <b>&\n\nsecond'), '<p>a &lt;b&gt;&amp;</p><p>second</p>');
  assert.equal(textToHtml(''), '');
});

test('adventures sort by order, keep the alert path, and drop non-https URLs', () => {
  const [first, second] = toAdventures([
    rec('/wknd-next/adventures/b', { headline: 'B', order: 2, ctaUrl: 'javascript:alert(1)' }),
    rec('/wknd-next/adventures/a', { headline: 'A', order: 1, layout: 'featured', alert: '/wknd-next/alerts/x' }),
  ]);
  assert.equal(first.headline, 'A');
  assert.equal(first.layout, 'featured');
  assert.equal(first.alertPath, '/wknd-next/alerts/x');
  assert.equal(second.layout, 'standard');
  assert.equal(second.ctaUrl, '');
});

test('personas and alerts take their slug from the record path', () => {
  const [p] = toPersonas([rec('/wknd-next/personas/maya-surfer', { name: 'Maya', label: 'Surfer' })]);
  assert.equal(p.slug, 'maya-surfer');
  assert.equal(p.label, 'Surfer');
  const [a] = toAlerts([rec('/wknd-next/alerts/leave-no-trace', { title: 'Fire ban', details: 'No fires' })]);
  assert.equal(a.slug, 'leave-no-trace');
  assert.equal(a.bodyHtml, '<p>No fires</p>');
});

test('alerts: an alert past its Expires on date is hidden; on the day itself it still shows', () => {
  const alert = (slug: string, expiresOn?: string): ScRecord => ({
    path: `/wknd-next/alerts/${slug}`, metadata: { expiresOn }, data: { title: slug },
  });
  const today = new Date('2026-12-08T12:00:00Z');
  const shown = toAlerts([
    alert('no-date'), alert('ended', '2026-12-07'), alert('ends-today', '2026-12-08'), alert('later', '2027-01-15'), alert('not-a-date', 'soon'),
  ], today).map((a) => a.slug);
  assert.deepEqual(shown, ['no-date', 'ends-today', 'later', 'not-a-date']);
});

test('images: the standard Image, an uploaded path and an older URL all reach the components', async () => {
  const { toFieldNotes, toHeroSet } = await import('../src/lib/sc-map.ts');
  const base = 'https://main--wknd-adventures--aemxsc.aem.live/';
  const [adv] = toAdventures([
    { path: '/wknd-next/adventures/a', data: { headline: 'A', image: { src: './media_9f.png', alt: 'Kayaks at dawn' } } },
  ], base);
  assert.deepEqual(adv.heroImage, { _publishUrl: `${base}media_9f.png`, alt: 'Kayaks at dawn' });
  const [note] = toFieldNotes([{ path: '/wknd-next/field-notes/n', data: { headline: 'N', image: 'https://x/n.jpg', imageAlt: 'Older alt' } }], base);
  assert.deepEqual(note.heroImage, { _publishUrl: 'https://x/n.jpg', alt: 'Older alt' });
  const hero = toHeroSet([{ path: '/wknd-next/hero/default', data: { title: 'T', image: { src: 'https://x/h.jpg', alt: 'Peaks' } } }], base);
  assert.equal(hero?.master.image, 'https://x/h.jpg');
  assert.equal(hero?.master.imageAlt, 'Peaks');
});
