// Run with: npm test (node --test; Node strips the TypeScript types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentBase, imageOf } from '../src/lib/sc-image.ts';

const BASE = contentBase('aemxsc', 'wknd-adventures', 'preview');

test('contentBase: the site on its tier', () => {
  assert.equal(BASE, 'https://main--wknd-adventures--aemxsc.aem.page/');
  assert.equal(contentBase('aemxsc', 'wknd-adventures', 'live'), 'https://main--wknd-adventures--aemxsc.aem.live/');
});

test('imageOf: a plain https URL (the older models) has no alt', () => {
  assert.deepEqual(imageOf('https://x/a.jpg'), { src: 'https://x/a.jpg', alt: '' });
});

test('imageOf: the standard Image carries src and alt', () => {
  assert.deepEqual(imageOf({ src: 'https://x/b.jpg', alt: ' A lake ' }), { src: 'https://x/b.jpg', alt: 'A lake' });
  assert.deepEqual(imageOf({ src: 'https://x/b.jpg', altText: 'old picker' }).alt, 'old picker');
  assert.deepEqual(imageOf({ src: 'https://x/b.jpg' }), { src: 'https://x/b.jpg', alt: '' });
});

test('imageOf: an uploaded image (./media_…) is served from the site on that tier', () => {
  assert.equal(imageOf({ src: './media_1a2b.png', alt: 'x' }, BASE).src, 'https://main--wknd-adventures--aemxsc.aem.page/media_1a2b.png');
  assert.equal(imageOf('./media_1a2b.png', contentBase('aemxsc', 'wknd-adventures', 'live')).src, 'https://main--wknd-adventures--aemxsc.aem.live/media_1a2b.png');
});

test('imageOf: nothing that is not https, and nothing when there is no src', () => {
  assert.deepEqual(imageOf('javascript:alert(1)', BASE), { src: '', alt: '' });
  assert.deepEqual(imageOf('http://x/a.jpg', BASE), { src: '', alt: '' });
  assert.deepEqual(imageOf({ src: 'data:image/png;base64,AAAA' }, BASE), { src: '', alt: '' });
  assert.deepEqual(imageOf('./media_1.png'), { src: '', alt: '' }); // no base to resolve against
  assert.deepEqual(imageOf({ alt: 'x' }, BASE), { src: '', alt: '' });
  assert.deepEqual(imageOf(undefined, BASE), { src: '', alt: '' });
  assert.deepEqual(imageOf(null, BASE), { src: '', alt: '' });
});
