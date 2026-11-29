// Run with: npm test (node --test; Node strips the TypeScript types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SECTION_MODELS, isSlug, toLandingPage, toSection,
} from '../src/lib/landing.ts';

const schema = JSON.parse(readFileSync(new URL('../docs/sc-setup/schemas/wknd-landing-page.schema.json', import.meta.url), 'utf8'));

test('the app knows the model\'s components, in its oneOf order (Studio adds by index)', () => {
  const refs = schema.properties.sections.items.oneOf.map((v: { $ref: string }) => v.$ref.split('/').pop());
  const defs = refs.map((name: string) => schema.$defs[name]);
  assert.deepEqual(defs.map((d: { properties: { type: { const: string } } }) => d.properties.type.const), SECTION_MODELS.map((m) => m.type));
  assert.deepEqual(defs.map((d: { title: string }) => d.title), SECTION_MODELS.map((m) => m.title));
});

test('sections: each type mapped, unknown entries dropped but indexes kept', () => {
  const page = toLandingPage({
    title: ' Patagonia ',
    image: 'http://not-https.example/x.jpg',
    sections: [
      { type: 'stat', value: '72 km', label: 'of trail' },
      { type: 'mystery' },
      { type: 'fieldNotes', count: 40 },
      { type: 'adventure', adventure: '/wknd-next/adventures/x' },
      { type: 'cta', heading: 'Go', buttonLabel: 'Book', buttonUrl: 'javascript:alert(1)' },
    ],
  });
  assert.equal(page.title, 'Patagonia');
  assert.equal(page.image, '', 'only https images');
  assert.deepEqual(page.entries.map(([i]) => i), [0, 2, 3, 4]);
  assert.deepEqual(page.sections[1], { type: 'fieldNotes', heading: 'Field Notes', count: 6 });
  assert.equal((page.sections[2] as { layout: string }).layout, 'featured');
  assert.equal((page.sections[3] as { buttonUrl: string }).buttonUrl, '', 'only https links');
});

test('an empty page is a blank canvas, not an error', () => {
  assert.deepEqual(toLandingPage({ title: 'New' }).sections, []);
  assert.deepEqual(toLandingPage(undefined).entries, []);
  assert.equal(toSection(null), null);
});

test('slugs', () => {
  assert.ok(isSlug('patagonia-season'));
  assert.ok(!isSlug('../etc'));
  assert.ok(!isSlug('Patagonia'));
});
