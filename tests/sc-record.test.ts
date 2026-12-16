// Run with: npm test (node --test; Node strips the TypeScript types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NotFound, readDoc, resetKinds } from '../src/lib/sc-record.ts';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const doc = { metadata: { schemaName: 'wknd-persona' }, data: { name: 'Maya' } };
const daSc = 'https://da-sc.adobeaem.workers.dev';

function stub(routes: Record<string, () => Response>) {
  const asked: string[] = [];
  const fetchFn = (async (url: string) => {
    asked.push(url);
    const hit = Object.entries(routes).find(([part]) => url.includes(part));
    return hit ? hit[1]() : json(404, { error: 'not found' });
  }) as unknown as typeof fetch;
  return { fetchFn, asked };
}

test('Helix 6: the record comes from Edge Delivery, and only from there once known', async () => {
  resetKinds();
  const sc = { org: 'exp-workspace', site: 'frescopa6', daSc };
  const { fetchFn, asked } = stub({ 'main--frescopa6--exp-workspace.aem.page': () => json(200, doc) });
  assert.deepEqual(await readDoc(sc, 'preview', '/wknd-next/personas/maya', fetchFn), doc);
  await readDoc(sc, 'preview', '/wknd-next/personas/sam', fetchFn);
  assert.deepEqual(asked, [
    'https://main--frescopa6--exp-workspace.aem.page/wknd-next/personas/maya.json',
    'https://main--frescopa6--exp-workspace.aem.page/wknd-next/personas/sam.json',
  ]);
});

test('DA: no record JSON on Edge Delivery, so da-sc, and only da-sc after that', async () => {
  resetKinds();
  const sc = { org: 'aemxsc', site: 'wknd-adventures', daSc };
  const { fetchFn, asked } = stub({ 'da-sc.adobeaem.workers.dev': () => json(200, doc) });
  await readDoc(sc, 'live', '/wknd-next/personas/maya', fetchFn);
  await readDoc(sc, 'live', '/wknd-next/personas/sam', fetchFn);
  assert.equal(asked[0], 'https://main--wknd-adventures--aemxsc.aem.live/wknd-next/personas/maya.json');
  assert.deepEqual(asked.slice(1), [
    `${daSc}/live/aemxsc/wknd-adventures/wknd-next/personas/maya`,
    `${daSc}/live/aemxsc/wknd-adventures/wknd-next/personas/sam`,
  ]);
});

test('a sheet is not a record; nowhere at all is NotFound', async () => {
  resetKinds();
  const sc = { org: 'aemxsc', site: 'wknd-adventures', daSc };
  const sheet = stub({ 'aem.page': () => json(200, { total: 1, data: [{ a: 1 }] }), 'da-sc': () => json(200, doc) });
  assert.deepEqual(await readDoc(sc, 'preview', '/wknd-next/x', sheet.fetchFn), doc);
  resetKinds();
  await assert.rejects(readDoc(sc, 'preview', '/gone', stub({}).fetchFn), NotFound);
});
