// Live drafts from SC Studio (AEMXSC/sc-studio): while an author types, Studio posts
//   { type: 'structured-content', org, site, path, data }
// to this app in its preview frame (the same messages as Frescopa Studio). The page
// shows the draft by patching the elements rendered from that record, found by
// data-content-path, field by field through their data-aue-prop markers.
// Pure, so it is unit-tested (tests/studio-drafts.test.ts).

import { ungroup } from './adventure-groups.ts';
import { imageOf } from './sc-image.ts';
import { textToHtml } from './sc-text.ts';

export type PatchKind = 'text' | 'html' | 'image';
export interface Patch {
  readonly prop: string;
  readonly kind: PatchKind;
  readonly value: string;
  /** An image's alt text, when the field has one. */
  readonly alt?: string;
}

// Record field -> the data-aue-prop markers it renders into (the CF field names the
// components already use). One field can land on different markers per component.
const FIELD_PROPS: Readonly<Record<string, readonly (readonly [string, PatchKind])[]>> = {
  title: [['termsReference', 'text'], ['title', 'text']],
  details: [['termDetails', 'html']],
  pretitle: [['pretitle', 'text']],
  headline: [['headline', 'text']],
  detail: [['detail', 'html']],
  main: [['main', 'html']],
  callToAction: [['callToAction', 'text']],
  subtitle: [['subtitle', 'text']],
  description: [['description', 'text']],
  ctaLabel: [['ctalabel', 'text']],
  name: [['name', 'text']],
  image: [['heroImage', 'image'], ['bannerimage', 'image']],
};

/** The same map turned round: every data-aue-prop marker -> the record field it shows. */
export function propFields(): Record<string, string> {
  return Object.fromEntries(Object.entries(FIELD_PROPS)
    .flatMap(([field, markers]) => markers.map(([prop]) => [prop, field] as const)));
}

/**
 * The markers for SC Studio's page-mode bridge (data-aue-prop -> record field), listing
 * only those whose name differs from the field's.
 */
export function bridgeProps(): Record<string, string> {
  return Object.fromEntries(Object.entries(propFields()).filter(([prop, field]) => prop !== field));
}

// SC Studio's frame, on any branch: DA serves apps from preview.da.live (and code
// from aem.page/aem.live while developing). AEMXSC/sc-studio, or adobe-rnd/aem-apps
// where Studio is moving (PR #102).
const STUDIO_ORIGIN = /^https:\/\/[a-z0-9-]+--(sc-studio--aemxsc|aem-apps--adobe-rnd)\.(preview\.da\.live|aem\.(page|live))$/;

// The da.live form editor's Preview and Split views send the same drafts.
const DA_ORIGIN = 'https://da.live';

export function isStudioOrigin(origin: string): boolean {
  return origin === DA_ORIGIN || STUDIO_ORIGIN.test(origin);
}

// Studio served by `aem up` (?ref=local) frames a local app: allowed only when this app is local too.
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/** A message from SC Studio: its origins, or local Studio when this app runs locally. */
export function isStudioFrame(origin: string, self: string): boolean {
  return isStudioOrigin(origin) || (LOCAL_ORIGIN.test(self) && LOCAL_ORIGIN.test(origin));
}

export interface Draft {
  readonly org: string;
  readonly site: string;
  readonly path: string;
  readonly data: Readonly<Record<string, unknown>>;
}

/** The draft in a Studio message for this site, or null. */
export function readDraft(message: unknown, org: string, site: string): Draft | null {
  const m = message as Partial<Draft> & { type?: string };
  if (m?.type !== 'structured-content' || m.org !== org || m.site !== site) return null;
  if (typeof m.path !== 'string' || !m.path.startsWith('/') || !m.data || typeof m.data !== 'object') return null;
  return { org, site, path: m.path, data: m.data };
}

/**
 * What to change on the page for a draft's fields. An image field is a URL or the standard Image
 * ({ src, alt }); `base` is the site's origin, where an uploaded image (./media_…) is served.
 * Unknown or empty images are skipped.
 */
export function patchesFor(data: Readonly<Record<string, unknown>>, base = ''): Patch[] {
  // an adventure's card and booking groups patch the same markers as its older flat fields
  return Object.entries(ungroup(data)).flatMap(([field, value]) => (FIELD_PROPS[field] ?? []).flatMap(([prop, kind]): Patch[] => {
    if (kind === 'image') {
      const { src, alt } = imageOf(value, base);
      return src ? [{ prop, kind, value: src, ...(alt ? { alt } : {}) }] : [];
    }
    const text = typeof value === 'string' ? value : '';
    return [{ prop, kind, value: kind === 'html' ? textToHtml(text) : text.trim() }];
  }));
}
