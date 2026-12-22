'use client';

import { useEffect } from 'react';
import type { PersonaCF } from '@/lib/cf-delivery';
import { resolveTokens } from '@/lib/personalize';
import { DRAFT_EVENT, type LiveDraft } from '@/lib/live-preview';
import { contentBase } from '@/lib/sc-image';
import { isStudioOrigin, patchesFor, readDraft } from '@/lib/studio-drafts';

// Shows live drafts from SC Studio (see src/lib/studio-drafts.ts) and from the structured
// content editor's Live Preview (LivePreview.tsx). Mounted only in sc mode on the preview
// tier. It tells Studio it's ready, then patches the elements of the record being edited
// as drafts arrive. Nothing is saved or fetched: the next real load shows the previewed
// record again.
export default function StudioDrafts({ org, site, persona }: {
  org: string;
  site: string;
  persona: PersonaCF | undefined;
}) {
  useEffect(() => {
    if (window.parent === window) return undefined;
    // patches every element rendered from the record; returns how many it found
    const show = (path: string, data: Readonly<Record<string, unknown>>): number => {
      const value = path.replace(/["\\]/g, '\\$&');
      const patches = patchesFor(data, contentBase(org, site, 'preview'));
      const roots = document.querySelectorAll<HTMLElement>(`[data-content-path="${value}"]`);
      roots.forEach((root) => {
        // the hero resolves {{profile.*}} tokens, as on a normal load
        const resolve = (text: string) => (root.classList.contains('hero-section') ? resolveTokens(text, persona) : text);
        patches.forEach(({ prop, kind, value: v, alt }) => {
          root.querySelectorAll<HTMLElement>(`[data-aue-prop="${prop}"]`).forEach((el) => {
            // only this record's own fields, not a nested record's (an adventure's linked alert)
            if (el.closest('[data-content-path]') !== root) return;
            if (kind === 'image') {
              (el as HTMLImageElement).src = v;
              if (alt !== undefined) (el as HTMLImageElement).alt = alt;
            }
            else if (kind === 'html') el.innerHTML = v; // escaped by textToHtml
            else el.textContent = resolve(v);
          });
        });
      });
      return roots.length;
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || !isStudioOrigin(event.origin)) return;
      const draft = readDraft(event.data, org, site);
      if (draft) show(draft.path, draft.data);
    };
    // the kit already checked who sent it: only the document open in the editor arrives
    const onLiveDraft = (event: Event) => {
      const { path, data } = (event as CustomEvent<LiveDraft>).detail;
      if (show(path, data) > 0) event.preventDefault();
    };
    window.addEventListener('message', onMessage);
    window.addEventListener(DRAFT_EVENT, onLiveDraft);
    window.parent.postMessage({ type: 'structured-content-ready' }, '*'); // carries no data
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener(DRAFT_EVENT, onLiveDraft);
    };
  }, [org, site, persona]);
  return null;
}
