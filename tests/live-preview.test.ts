// Run with: npm test (node --test; Node strips the TypeScript types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPreviewHost, pointerOf, previewHosts, sectionPointer, toLiveDraft,
} from '../src/lib/live-preview.ts';
import { bridgeProps, propFields } from '../src/lib/studio-drafts.ts';

const APP = 'https://wknd-next-sc.vercel.app';

test('hosts: da.live, da-live branch previews and the aem-apps extension only', () => {
  assert.ok(isPreviewHost('https://da.live', APP));
  assert.ok(isPreviewHost('https://sclive--da-live--adobe.aem.live', APP));
  assert.ok(isPreviewHost('https://main--aem-apps--adobe-rnd.aem.page', APP));
  assert.ok(isPreviewHost('https://scpreview--aem-apps--adobe-rnd.aem.live', APP));
  assert.ok(!isPreviewHost('https://evil.da.live', APP));
  assert.ok(!isPreviewHost('https://da.live.evil.com', APP));
  assert.ok(!isPreviewHost('http://da.live', APP));
  assert.ok(!isPreviewHost('https://main--aem-apps--evil.aem.page', APP));
  assert.ok(!isPreviewHost('https://main--aem-apps--adobe-rnd.aem.page.evil.com', APP));
  assert.ok(!isPreviewHost('https://main--sc-studio--aemxsc.preview.da.live', APP));
});

test('hosts: a local extension only for a local app', () => {
  assert.ok(!isPreviewHost('http://localhost:3000', APP));
  assert.ok(isPreviewHost('http://localhost:3000', 'http://127.0.0.1:3001'));
  assert.equal(previewHosts(APP).length, 3);
});

test('toLiveDraft: needs a site path and an object', () => {
  assert.deepEqual(toLiveDraft({ title: 'T' }, '/wknd-next/alerts/x'), { path: '/wknd-next/alerts/x', data: { title: 'T' } });
  assert.equal(toLiveDraft({ title: 'T' }, 'wknd-next/alerts/x'), null);
  assert.equal(toLiveDraft({ title: 'T' }, undefined), null);
  assert.equal(toLiveDraft(null, '/wknd-next/alerts/x'), null);
  assert.equal(toLiveDraft(['a'], '/wknd-next/alerts/x'), null);
});

test('pointers: CF-named markers point at the record field, others at their own name', () => {
  assert.equal(pointerOf('termsReference'), '/title');
  assert.equal(pointerOf('heroImage'), '/image');
  assert.equal(pointerOf('bannerimage'), '/image');
  assert.equal(pointerOf('ctalabel'), '/ctaLabel');
  assert.equal(pointerOf('headline'), '/headline');
  assert.equal(pointerOf('unknownProp'), '/unknownProp');
  assert.equal(sectionPointer(2), '/sections/2');
});

test('propFields covers every marker; bridgeProps keeps only the renamed ones', () => {
  const all = propFields();
  assert.equal(all.headline, 'headline');
  assert.equal(all.termDetails, 'details');
  assert.deepEqual(Object.keys(bridgeProps()).sort(), Object.keys(all).filter((p) => all[p] !== p).sort());
});
