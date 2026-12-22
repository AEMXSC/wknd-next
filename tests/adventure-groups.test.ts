// Run with: npm test (node --test; Node strips the TypeScript types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupOf, isAdventurePath, regroup, ungroup } from '../src/lib/adventure-groups.ts';
import { toAdventures } from '../src/lib/sc-map.ts';
import { patchesFor } from '../src/lib/studio-drafts.ts';
import { pointerOf } from '../src/lib/live-preview.ts';

const flat = {
  pretitle: 'Surf · 7 days',
  headline: 'Find your line',
  detail: 'Warm water.',
  callToAction: 'Book a spot',
  ctaUrl: 'https://wknd-adventures.com/surf',
  image: { src: 'https://x/surf.jpg', alt: 'Waves' },
  layout: 'standard',
  alert: '/wknd-next/alerts/x',
  order: 2,
};
const grouped = {
  card: {
    pretitle: 'Surf · 7 days', headline: 'Find your line', detail: 'Warm water.', image: { src: 'https://x/surf.jpg', alt: 'Waves' },
  },
  booking: { callToAction: 'Book a spot', ctaUrl: 'https://wknd-adventures.com/surf' },
  layout: 'standard',
  alert: '/wknd-next/alerts/x',
  order: 2,
};

test('regroup puts the card and booking fields in their groups and keeps the rest on top', () => {
  assert.deepEqual(regroup(flat), grouped);
  assert.deepEqual(regroup(grouped), grouped); // already grouped: unchanged
  assert.deepEqual(regroup({ headline: 'H', order: 1 }), { card: { headline: 'H' }, order: 1 }); // no empty booking
});

test('ungroup reads both shapes the same', () => {
  assert.deepEqual(ungroup(grouped), flat);
  assert.deepEqual(ungroup(flat), flat);
  assert.deepEqual(ungroup({ card: 'not an object', headline: 'H' }), { headline: 'H' });
});

test('the app renders a grouped adventure exactly like a flat one', () => {
  const path = '/wknd-next/adventures/costa-rica-surf';
  assert.deepEqual(
    toAdventures([{ path, metadata: {}, data: grouped }]),
    toAdventures([{ path, metadata: {}, data: flat }]),
  );
  const byProp = (patches: ReturnType<typeof patchesFor>) => [...patches].sort((a, b) => a.prop.localeCompare(b.prop));
  assert.deepEqual(byProp(patchesFor(grouped)), byProp(patchesFor(flat)));
});

test('Live Preview points an adventure field into its group, other records at the top', () => {
  assert.ok(isAdventurePath('/wknd-next/adventures/costa-rica-surf'));
  assert.ok(!isAdventurePath('/wknd-next/field-notes/ultralight-packing'));
  assert.equal(groupOf('ctaUrl'), 'booking');
  assert.equal(groupOf('layout'), undefined);
  const adventure = '/wknd-next/adventures/costa-rica-surf';
  assert.equal(pointerOf('headline', undefined, adventure), '/card/headline');
  assert.equal(pointerOf('heroImage', undefined, adventure), '/card/image');
  assert.equal(pointerOf('callToAction', undefined, adventure), '/booking/callToAction');
  assert.equal(pointerOf('headline', undefined, '/wknd-next/field-notes/ultralight-packing'), '/headline');
  assert.equal(pointerOf('termsReference', undefined, '/wknd-next/alerts/x'), '/title');
});
