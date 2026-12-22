// Live Preview in Experience Workspace's structured content editor. Its Live Preview view
// (adobe-rnd/aem-apps tools/plugins/sc-live) frames this app and streams the author's unsaved
// record through the structured content preview kit (adobe/da-nx docs/sc-preview-sdk.md, v1).
// LivePreview.tsx loads the kit only when framed; drafts go to the same patchers as
// SC Studio's (StudioDrafts, LandingCanvas) as a DRAFT_EVENT on window. Click to edit uses
// the markers the components already carry, mapped here to the kit's data-sc-* tags.
// Pure, so it is unit-tested (tests/live-preview.test.ts).

import { groupOf, isAdventurePath } from './adventure-groups.ts';
import { propFields } from './studio-drafts.ts';

/** Window event carrying a LiveDraft. A listener that shows it calls preventDefault(). */
export const DRAFT_EVENT = 'wknd:live-draft';

export interface LiveDraft {
  /** The DA document path, site relative and without .json: '/wknd-next/adventures/x'. */
  readonly path: string;
  readonly data: Readonly<Record<string, unknown>>;
}

// Who may frame the app and send drafts: da.live, da-live branch previews (the editor until
// Live Preview ships) and the aem-apps Live Preview extension, on any branch.
const HOSTS: readonly (string | RegExp)[] = [
  'https://da.live',
  /^https:\/\/[a-z0-9-]+--da-live--adobe\.aem\.(page|live)$/,
  /^https:\/\/[a-z0-9-]+--aem-apps--adobe-rnd\.aem\.(page|live)$/,
];

// A local extension (aem up) frames a local app only.
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/** The origins to pass to the kit's connect({ hosts }), for an app served from `self`. */
export function previewHosts(self: string): readonly (string | RegExp)[] {
  return LOCAL.test(self) ? [...HOSTS, LOCAL] : HOSTS;
}

/** Whether `origin` is one of previewHosts(self), matched the way the kit matches them. */
export function isPreviewHost(origin: string, self: string): boolean {
  return previewHosts(self).some((h) => (typeof h === 'string' ? h === origin : h.test(origin)));
}

/** The draft in a record the kit delivered, or null. */
export function toLiveDraft(data: unknown, path: unknown): LiveDraft | null {
  if (typeof path !== 'string' || !path.startsWith('/')) return null;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  return { path, data: data as Readonly<Record<string, unknown>> };
}

/**
 * The kit's JSON pointer (into the record's data) for a data-aue-prop marker on the record at
 * `path`. An adventure's card and booking fields sit in their group: '/card/headline'.
 */
export function pointerOf(prop: string, fields: Readonly<Record<string, string>> = propFields(), path = ''): string {
  const field = fields[prop] ?? prop;
  const group = isAdventurePath(path) ? groupOf(field) : undefined;
  return group ? `/${group}/${field}` : `/${field}`;
}

/** The pointer for a landing page section (the record's `sections` list). */
export const sectionPointer = (index: number): string => `/sections/${index}`;
