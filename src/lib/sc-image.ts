// An image field of a structured-content record, in either shape:
//   - the standard Image (SC SDK shared schema): { src, alt }, which SC Studio's asset field stores
//   - a plain https URL string, which the older WKND models stored (alt was a separate field)
// An uploaded image is kept relative to the site (./media_…), so it is resolved against
// the site's own origin on the tier being read. Pure, so it is unit-tested (tests/sc-image.test.ts).

export interface ScImage {
  readonly src: string;
  readonly alt: string;
}

const NONE: ScImage = { src: '', alt: '' };

/** The site's own origin on a tier: where a relative image path (./media_…) is served. */
export function contentBase(org: string, site: string, tier: 'live' | 'preview'): string {
  return `https://main--${site}--${org}.aem.${tier === 'live' ? 'live' : 'page'}/`;
}

/** An https address, resolving a path relative to the site against `base`. Anything else is ''. */
function resolve(src: string, base: string): string {
  const text = src.trim();
  if (!text) return '';
  try {
    const url = new URL(text, base || undefined);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

/** The image of a record field: its address (resolved) and alt text; empty when there is none. */
export function imageOf(value: unknown, base = ''): ScImage {
  if (typeof value === 'string') {
    const src = resolve(value, base);
    return src ? { src, alt: '' } : NONE;
  }
  const v = value as { src?: unknown; alt?: unknown; altText?: unknown } | null;
  if (!v || typeof v.src !== 'string') return NONE;
  const src = resolve(v.src, base);
  const alt = [v.alt, v.altText].find((a): a is string => typeof a === 'string') ?? '';
  return src ? { src, alt: alt.trim() } : NONE;
}
