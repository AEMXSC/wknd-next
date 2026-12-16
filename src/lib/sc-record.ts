// One structured content record, from whichever delivery serves its site (used by sc-delivery.ts).
// A Helix 6 site (the Source Bus) serves the record itself as JSON at
// main--<site>--<org>.aem.page<path>.json (live: aem.live); a DA site serves it through the da-sc
// worker. Both return { metadata, data }. The first record a site answers decides which one it is,
// and it is remembered, so each record costs one request after that.

import type { ScConfig, ScTier } from './aem-config';

const FETCH_TIMEOUT_MS = 5000;

export interface ScDoc {
  readonly metadata?: { readonly schemaName?: string; readonly [key: string]: unknown };
  readonly data?: Record<string, unknown>;
}

/** Neither delivery has the record on this tier: not previewed (or published) yet. */
export class NotFound extends Error {}

type Kind = 'helix6' | 'da';
const kinds = new Map<string, Kind>();

type Site = Pick<ScConfig, 'org' | 'site' | 'daSc'>;
const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

export const helix6Url = (sc: Site, tier: ScTier, path: string) => `https://main--${sc.site}--${sc.org}.aem.${tier === 'live' ? 'live' : 'page'}${encodePath(path)}.json`;
export const daScUrl = (sc: Site, tier: ScTier, path: string) => `${sc.daSc}/${tier}/${sc.org}/${sc.site}${encodePath(path)}`;

// a record, not a sheet: a sheet at the same .json path has a list for its data
function isDoc(json: unknown): json is ScDoc {
  const data = (json as ScDoc | null)?.data;
  return Boolean(data) && typeof data === 'object' && !Array.isArray(data);
}

async function read(url: string, fetchFn: typeof fetch): Promise<ScDoc | null> {
  const res = await fetchFn(url, { cache: 'no-store', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`[sc-record] ${url} returned HTTP ${res.status}`);
  const json: unknown = await res.json();
  return isDoc(json) ? json : null;
}

export async function readDoc(sc: Site, tier: ScTier, path: string, fetchFn: typeof fetch = fetch): Promise<ScDoc> {
  const key = `${sc.org}/${sc.site}`;
  const known = kinds.get(key);
  for (const kind of known ? [known] : (['helix6', 'da'] as const)) {
    const doc = await read(kind === 'helix6' ? helix6Url(sc, tier, path) : daScUrl(sc, tier, path), fetchFn);
    if (doc) {
      kinds.set(key, kind);
      return doc;
    }
  }
  throw new NotFound(`${key}${path} (${tier})`);
}

/** For tests: forget what each site turned out to be. */
export const resetKinds = () => kinds.clear();
