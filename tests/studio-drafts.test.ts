// Run with: npm test (node --test; Node strips the TypeScript types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bridgeProps, isStudioOrigin, patchesFor, readDraft } from '../src/lib/studio-drafts.ts';

test('origin: only SC Studio frames, on any branch', () => {
  assert.ok(isStudioOrigin('https://main--sc-studio--aemxsc.preview.da.live'));
  assert.ok(isStudioOrigin('https://feat-live-form--sc-studio--aemxsc.aem.page'));
  assert.ok(isStudioOrigin('https://sc-studio--aem-apps--adobe-rnd.aem.page'));
  assert.ok(isStudioOrigin('https://da.live'));
  assert.ok(!isStudioOrigin('https://evil.da.live'));
  assert.ok(!isStudioOrigin('https://da.live.evil.com'));
  assert.ok(!isStudioOrigin('http://da.live'));
  assert.ok(!isStudioOrigin('https://sc-studio--aem-apps--evil.aem.page'));
  assert.ok(!isStudioOrigin('https://main--sc-studio--evil.preview.da.live'));
  assert.ok(!isStudioOrigin('https://main--sc-studio--aemxsc.preview.da.live.evil.com'));
  assert.ok(!isStudioOrigin('http://main--sc-studio--aemxsc.preview.da.live'));
});

test('readDraft: needs the type, this site, a path and data', () => {
  const ok = {
    type: 'structured-content', org: 'aemxsc', site: 'wknd-adventures', path: '/wknd-next/alerts/x', data: { title: 'T' },
  };
  assert.deepEqual(readDraft(ok, 'aemxsc', 'wknd-adventures')?.path, '/wknd-next/alerts/x');
  assert.equal(readDraft({ ...ok, site: 'other' }, 'aemxsc', 'wknd-adventures'), null);
  assert.equal(readDraft({ ...ok, type: 'structured-content-ready' }, 'aemxsc', 'wknd-adventures'), null);
  assert.equal(readDraft({ ...ok, data: undefined }, 'aemxsc', 'wknd-adventures'), null);
  assert.equal(readDraft(null, 'aemxsc', 'wknd-adventures'), null);
});

test('patches: fields map to the markers the components use; long text is escaped', () => {
  const patches = patchesFor({ title: 'Fire ban', details: 'a <b>\n\nb', order: 3 });
  assert.deepEqual(patches, [
    { prop: 'termsReference', kind: 'text', value: 'Fire ban' },
    { prop: 'title', kind: 'text', value: 'Fire ban' },
    { prop: 'termDetails', kind: 'html', value: '<p>a &lt;b&gt;</p><p>b</p>' },
  ]);
});

test('patches: images take https strings or the picker { src }, nothing else', () => {
  assert.equal(patchesFor({ image: 'https://x/a.jpg' })[0].value, 'https://x/a.jpg');
  assert.equal(patchesFor({ image: { src: 'https://x/b.jpg', altText: 'b' } })[0].value, 'https://x/b.jpg');
  assert.deepEqual(patchesFor({ image: 'javascript:alert(1)' }), []);
  assert.deepEqual(patchesFor({ image: '' }), []);
});

test('bridgeProps: markers whose name differs map back to their record field', () => {
  assert.deepEqual(bridgeProps(), {
    termsReference: 'title',
    termDetails: 'details',
    ctalabel: 'ctaLabel',
    heroImage: 'image',
    bannerimage: 'image',
  });
});

test('Studio frames: its https origins anywhere, local Studio only for a local app', async () => {
  const { isStudioFrame } = await import('../src/lib/studio-drafts.ts');
  assert.ok(isStudioFrame('https://main--sc-studio--aemxsc.preview.da.live', 'https://wknd-next-sc.vercel.app'));
  assert.ok(isStudioFrame('http://localhost:3000', 'http://localhost:3001'));
  assert.ok(!isStudioFrame('http://localhost:3000', 'https://wknd-next-sc.vercel.app'));
  assert.ok(!isStudioFrame('https://evil.example', 'http://localhost:3001'));
});

test('patches: the standard Image sends its alt text too; an uploaded image is served from the site', () => {
  const base = 'https://main--wknd-adventures--aemxsc.aem.page/';
  assert.deepEqual(patchesFor({ image: { src: './media_1a2b.png', alt: 'A lake' } }, base)[0], {
    prop: 'heroImage', kind: 'image', value: `${base}media_1a2b.png`, alt: 'A lake',
  });
  assert.deepEqual(patchesFor({ image: { src: './media_1a2b.png' } }), []); // nothing to resolve it against
});
