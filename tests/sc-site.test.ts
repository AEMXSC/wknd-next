// Run with: npm test (node --test; Node strips the TypeScript types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forSite } from '../src/lib/sc-site.ts';
import type { AemConfig } from '../src/lib/aem-config.ts';

const sc = {
  api: 'https://sc-api', daSc: 'https://da-sc', org: 'aemxsc', site: 'wknd-adventures', root: '/wknd-next', tier: 'live', bridge: '',
} as const;
const config = (source: 'sc' | 'cf') => ({ source, sc } as unknown as AemConfig);

test('a record path on its own is in the default site', () => {
  const r = forSite(config('sc'), { cf: '/wknd-next/personas/alex' });
  assert.equal(r.config.sc.site, 'wknd-adventures');
  assert.equal(r.cf, '/wknd-next/personas/alex');
});

test('?cf=/<org>/<site><path> reads that site and selects the record by its own path', () => {
  const r = forSite(config('sc'), { cf: '/adobe-rnd/wknd-test/wknd-next/personas/alex' });
  assert.deepEqual([r.config.sc.org, r.config.sc.site, r.cf], ['adobe-rnd', 'wknd-test', '/wknd-next/personas/alex']);
  assert.equal(r.config.sc.root, '/wknd-next');
});

test('?org=&site= reads that site (landing pages)', () => {
  const r = forSite(config('sc'), { org: 'aemxsc', site: 'sc-studio-test' });
  assert.equal(r.config.sc.site, 'sc-studio-test');
});

test('only AEM names get into the URLs; Content Fragment paths are left alone', () => {
  assert.equal(forSite(config('sc'), { org: '../x', site: 'y' }).config.sc.site, 'wknd-adventures');
  assert.equal(forSite(config('sc'), { cf: '/Bad/site/wknd-next/x' }).config.sc.site, 'wknd-adventures');
  const cf = forSite(config('cf'), { cf: '/content/dam/wknd-next/en/personas/alex' });
  assert.equal(cf.cf, '/content/dam/wknd-next/en/personas/alex');
  assert.equal(cf.config.sc.org, 'aemxsc');
});
