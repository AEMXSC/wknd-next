'use client';

import { useEffect } from 'react';
import {
  DRAFT_EVENT, pointerOf, previewHosts, sectionPointer, toLiveDraft,
} from '@/lib/live-preview';
import { propFields } from '@/lib/studio-drafts';

// Live Preview in the structured content editor (see src/lib/live-preview.ts). Mounted in sc
// mode. Outside a frame, or when no trusted editor answers within 3 s, it does nothing and the
// app shows its own content. Framed, it hands each draft to the page's patchers and tags the
// page so the author can click a field to find it in the form, or type plain text in place.

interface Preview {
  onRecord(callback: (data: unknown, record: { path?: string }) => unknown): void;
  enableSelection(options?: { root?: Element }): () => void;
}
interface Kit {
  connect(options: { hosts: readonly (string | RegExp)[] }): Promise<Preview | null>;
}

// One connection per page load: React runs effects twice in development, and a client-side
// navigation keeps the same frame and connection.
let started = false;

const painted = () => new Promise<void>((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
});

/** Adds the kit's data-sc-* tags beside the markers the components already render. */
function tag(root: ParentNode, fields: Readonly<Record<string, string>>): void {
  root.querySelectorAll<HTMLElement>('[data-content-path]:not([data-sc-path])').forEach((el) => {
    el.dataset.scPath = el.dataset.contentPath;
  });
  root.querySelectorAll<HTMLElement>('[data-sc-record]:not([data-sc-path])').forEach((el) => {
    el.dataset.scPath = el.dataset.scRecord;
  });
  root.querySelectorAll<HTMLElement>('[data-aue-prop]:not([data-sc-pointer])').forEach((el) => {
    const path = el.closest<HTMLElement>('[data-content-path]')?.dataset.contentPath ?? '';
    el.dataset.scPointer = pointerOf(el.dataset.aueProp ?? '', fields, path);
    if (el.dataset.aueLabel && !el.dataset.scLabel) el.dataset.scLabel = el.dataset.aueLabel;
    // the hero shows {{profile.*}} tokens resolved, so its text isn't the field's: select only
    if (el.closest('.hero-section')) el.dataset.scEdit = 'false';
  });
  root.querySelectorAll<HTMLElement>('[data-sc-index]:not([data-sc-pointer])').forEach((el) => {
    const index = Number(el.dataset.scIndex);
    if (Number.isInteger(index)) el.dataset.scPointer = sectionPointer(index);
  });
}

export default function LivePreview({ sdk }: { sdk: string }) {
  useEffect(() => {
    if (started || window.parent === window) return;
    started = true;
    (async () => {
      const { connect } = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ sdk)) as Kit;
      const preview = await connect({ hosts: previewHosts(window.location.origin) });
      if (!preview) return;
      const fields = propFields();
      tag(document.body, fields);
      new MutationObserver(() => tag(document.body, fields)).observe(document.body, { childList: true, subtree: true });
      preview.onRecord(async (data, record) => {
        const draft = toLiveDraft(data, record?.path);
        if (!draft) throw new Error('The record has no path or data');
        const event = new CustomEvent(DRAFT_EVENT, { detail: draft, cancelable: true });
        // nothing on this page shows the record: the editor keeps saying it isn't live
        if (window.dispatchEvent(event)) throw new Error(`This page doesn't show ${draft.path}`);
        await painted();
      });
      preview.enableSelection();
    })().catch((err: unknown) => console.warn('[live-preview]', err));
  }, [sdk]);
  return null;
}
