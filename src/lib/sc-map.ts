// Pure mapping from DA structured-content records to the shapes the components
// already render (the same ones cf-delivery.ts returns), so the page doesn't
// care which backend the content came from. No I/O here, so it is unit-tested
// directly (tests/sc-map.test.ts).

import type { Article, CFImageRef, Offer } from './aem-client.ts';
import { variationKey, type AlertCF, type HeroCF, type HeroSet, type PersonaCF } from './cf-delivery.ts';
import { ungroup } from './adventure-groups.ts';
import { imageOf } from './sc-image.ts';
import { textToHtml } from './sc-text.ts';

export interface ScRecord {
  readonly path: string;
  readonly metadata?: {
    readonly schemaName?: string;
    readonly title?: string;
    // delivered WKND metadata (the model's x-metadata fields); the internal ones are never published
    readonly markets?: readonly string[];
    readonly expiresOn?: string;
  };
  readonly data?: Readonly<Record<string, unknown>>;
}

export const SCHEMAS = {
  hero: 'wknd-hero',
  persona: 'wknd-persona',
  adventure: 'wknd-adventure',
  fieldNote: 'wknd-field-note',
  alert: 'wknd-trail-alert',
} as const;

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number.POSITIVE_INFINITY);
const httpsUrl = (v: unknown): string => (str(v).startsWith('https://') ? str(v) : '');
const slugOf = (path: string): string => path.split('/').pop() ?? '';

export { textToHtml };

/**
 * A record's image field as the components' image reference, with its alt text. The field is the
 * standard Image ({ src, alt }) or, in older models, a URL string with a separate imageAlt field.
 * `base` is the site's origin on the tier, where a relative path (./media_…) is served.
 */
function imageRef(d: Readonly<Record<string, unknown>>, base: string): CFImageRef {
  const { src, alt } = imageOf(d.image, base);
  return { _publishUrl: src, alt: alt || str(d.imageAlt) };
}

function toHero(r: ScRecord, variation: string, base: string): HeroCF {
  const d = r.data ?? {};
  const image = imageRef(d, base);
  return {
    path: r.path,
    variation,
    title: str(d.title),
    subtitle: str(d.subtitle),
    description: str(d.description),
    image: image._publishUrl ?? '',
    imageAlt: image.alt,
    ctaLabel: str(d.ctaLabel),
  };
}

/** The record with no persona is the default; each persona record overrides it. */
export function toHeroSet(records: readonly ScRecord[], base = ''): HeroSet | null {
  const master = records.find((r) => !str(r.data?.persona)) ?? records[0];
  if (!master) return null;
  const variations: Record<string, HeroCF> = {};
  records
    .filter((r) => r !== master && str(r.data?.persona))
    .forEach((r) => { variations[variationKey(str(r.data?.persona))] = toHero(r, str(r.data?.persona), base); });
  return { master: toHero(master, 'master', base), variations };
}

export function toPersonas(records: readonly ScRecord[]): PersonaCF[] {
  return records.map((r) => {
    const d = r.data ?? {};
    return {
      slug: slugOf(r.path),
      path: r.path,
      name: str(d.name),
      interest: str(d.interest),
      location: str(d.location),
      label: str(d.label) || str(d.name),
    };
  });
}

export function toAdventures(records: readonly ScRecord[], base = ''): Offer[] {
  return [...records]
    .sort((a, b) => num(a.data?.order) - num(b.data?.order))
    .map((r) => {
      const d = ungroup(r.data ?? {}); // card and booking groups, or an older flat record
      return {
        _path: r.path,
        pretitle: str(d.pretitle),
        headline: str(d.headline),
        detail: { html: textToHtml(str(d.detail)) },
        callToAction: str(d.callToAction),
        heroImage: imageRef(d, base),
        layout: str(d.layout) || 'standard',
        ctaUrl: httpsUrl(d.ctaUrl),
        alertPath: str(d.alert),
      };
    });
}

export function toFieldNotes(records: readonly ScRecord[], base = ''): Article[] {
  return records.map((r) => {
    const d = r.data ?? {};
    return {
      _path: r.path,
      headline: str(d.headline),
      main: { html: textToHtml(str(d.main)) },
      heroImage: imageRef(d, base),
    };
  });
}

/** Whether a record's Expires on (YYYY-MM-DD, metadata) is before today: shown through that day. */
export function isExpired(r: ScRecord, today: Date = new Date()): boolean {
  const on = str(r.metadata?.expiresOn);
  return /^\d{4}-\d{2}-\d{2}$/.test(on) && on < today.toISOString().slice(0, 10);
}

/** Trail alerts, without the ones past their Expires on date. */
export function toAlerts(records: readonly ScRecord[], today: Date = new Date()): AlertCF[] {
  return records.filter((r) => !isExpired(r, today)).map((r) => ({
    slug: slugOf(r.path),
    path: r.path,
    title: str(r.data?.title),
    bodyHtml: textToHtml(str(r.data?.details)),
  }));
}
