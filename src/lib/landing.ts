// WKND landing pages (sc mode): a record of the wknd-landing-page model, built section by
// section in SC Studio. The model lists which components a page can have; this app decides
// how each one looks. Pure, so it is unit-tested (tests/landing.test.ts).

import { imageOf } from './sc-image.ts';

/**
 * The components a section can be, in the order of the model's section `type` list
 * (docs/sc-setup/schemas/wknd-landing-page.schema.json; the GA format has no oneOf).
 */
export const SECTION_MODELS = [
  { type: 'adventure', title: 'Adventure' },
  { type: 'alert', title: 'Trail alert' },
  { type: 'fieldNotes', title: 'Field notes' },
  { type: 'stat', title: 'Stat' },
  { type: 'quote', title: 'Quote' },
  { type: 'cta', title: 'Call to action' },
] as const;

export type SectionType = typeof SECTION_MODELS[number]['type'];

export type Section =
  | { readonly type: 'adventure'; readonly adventure: string; readonly layout: 'featured' | 'card' }
  | { readonly type: 'alert'; readonly alert: string }
  | { readonly type: 'fieldNotes'; readonly heading: string; readonly count: number }
  | { readonly type: 'stat'; readonly value: string; readonly label: string }
  | { readonly type: 'quote'; readonly quote: string; readonly attribution: string }
  | { readonly type: 'cta'; readonly heading: string; readonly text: string; readonly buttonLabel: string; readonly buttonUrl: string };

export interface LandingPage {
  readonly tag: string;
  readonly title: string;
  readonly intro: string;
  readonly image: string;
  readonly imageAlt: string;
  readonly sections: readonly Section[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const httpsUrl = (v: unknown): string => (str(v).startsWith('https://') ? str(v) : '');

/** One section from record data; an entry of no known type is dropped. */
export function toSection(raw: unknown): Section | null {
  const s = (raw ?? {}) as Record<string, unknown>;
  switch (s.type) {
    case 'adventure': return { type: 'adventure', adventure: str(s.adventure), layout: s.layout === 'card' ? 'card' : 'featured' };
    case 'alert': return { type: 'alert', alert: str(s.alert) };
    case 'fieldNotes': {
      const n = typeof s.count === 'number' && Number.isInteger(s.count) ? s.count : 3;
      return { type: 'fieldNotes', heading: str(s.heading) || 'Field Notes', count: Math.min(6, Math.max(1, n)) };
    }
    case 'stat': return { type: 'stat', value: str(s.value), label: str(s.label) };
    case 'quote': return { type: 'quote', quote: str(s.quote), attribution: str(s.attribution) };
    case 'cta': return {
      type: 'cta', heading: str(s.heading), text: str(s.text), buttonLabel: str(s.buttonLabel), buttonUrl: httpsUrl(s.buttonUrl),
    };
    default: return null;
  }
}

/**
 * A landing page from record data (the published record, or a Studio draft). Sections keep
 * their index in the record, which Studio's actions refer to, even when one is dropped.
 */
export function toLandingPage(data: Readonly<Record<string, unknown>> | undefined, base = ''): LandingPage & { readonly entries: readonly (readonly [number, Section])[] } {
  const d = data ?? {};
  const image = imageOf(d.image, base);
  const list = Array.isArray(d.sections) ? d.sections : [];
  const entries = list.map((raw, i) => [i, toSection(raw)] as const)
    .filter((e): e is readonly [number, Section] => e[1] !== null);
  return {
    tag: str(d.tag),
    title: str(d.title),
    intro: str(d.intro),
    image: image.src,
    imageAlt: image.alt,
    sections: entries.map(([, s]) => s),
    entries,
  };
}

/** A landing page's slug from the URL: lower-case words and hyphens only. */
export const isSlug = (slug: string): boolean => /^[a-z0-9][a-z0-9-]{0,80}$/.test(slug);

/** The component title for a section type, as Studio's toolbar and menus name it. */
export const titleOf = (type: SectionType): string => SECTION_MODELS.find((m) => m.type === type)?.title ?? 'Section';
