'use client';

import {
  useCallback, useEffect, useMemo, useRef, useState, type MouseEvent,
} from 'react';
import type { Article, Offer } from '@/lib/aem-client';
import type { AlertCF } from '@/lib/cf-delivery';
import { toLandingPage } from '@/lib/landing';
import { DRAFT_EVENT, type LiveDraft } from '@/lib/live-preview';
import { isStudioFrame, readDraft } from '@/lib/studio-drafts';
import { toAdventures, toAlerts } from '@/lib/sc-map';
import { LandingHero, SectionBody, bandOf, type Lookups } from './LandingSections';

// A WKND landing page. Outside Studio it's just the page. Framed by Studio on the preview tier,
// it shows the author's draft as they type and a click on a section opens that section's fields
// in Studio's form (Studio decides which; the sections themselves are added, moved and removed
// in the form's list):
//   page -> Studio  structured-content-select { path, pointer, index }  (null: the page)
//   Studio -> page  structured-content (draft), structured-content-focus { pointer, index }
// A draft for another record is one this page references (an adventure or alert opened in
// Studio's rail): its card shows the change as it's typed.

const POINTER = '/data/sections';

interface Props {
  readonly path: string;
  readonly org: string;
  readonly site: string;
  readonly data: Readonly<Record<string, unknown>>;
  readonly adventures: readonly Offer[];
  readonly alerts: readonly AlertCF[];
  readonly notes: readonly Article[];
  readonly publish: string;
  /** The site's origin on this tier, where an uploaded image (./media_…) is served. */
  readonly base: string;
}

export default function LandingCanvas(props: Props) {
  const { path, org, site, base } = props;
  const [data, setData] = useState(props.data);
  const [studio, setStudio] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  // drafts of records this page references, edited in Studio's rail: path -> data
  const [shared, setShared] = useState<Readonly<Record<string, Readonly<Record<string, unknown>>>>>({});
  const studioRef = useRef<string | null>(null);
  const scrollTo = useRef(false);

  // outside Studio a refresh (LiveRefresh) replaces the page; inside, drafts own it
  useEffect(() => { if (!studioRef.current) setData(props.data); }, [props.data]);

  const post = useCallback((message: Record<string, unknown>) => {
    if (studioRef.current) window.parent.postMessage({ ...message, path, pointer: POINTER }, studioRef.current);
  }, [path]);
  const select = (index: number | null) => {
    setSelected(index);
    post({ type: 'structured-content-select', index });
  };

  useEffect(() => {
    if (window.parent === window) return undefined;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent || !isStudioFrame(e.origin, window.location.origin)) return;
      const m = e.data as { type?: string; pointer?: string; index?: unknown };
      if (m?.type === 'structured-content-focus' && e.origin === studioRef.current && m.pointer === POINTER) {
        if (m.index === null || Number.isInteger(m.index)) {
          scrollTo.current = true;
          setSelected(m.index as number | null);
        }
        return;
      }
      const draft = readDraft(e.data, org, site);
      if (!draft) return;
      if (draft.path !== path) {
        if (e.origin === studioRef.current) setShared((all) => ({ ...all, [draft.path]: draft.data }));
        return;
      }
      studioRef.current = e.origin;
      setStudio(e.origin);
      setData(draft.data);
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'structured-content-ready' }, '*'); // carries no data
    return () => window.removeEventListener('message', onMessage);
  }, [org, site, path]);

  // Live Preview in the structured content editor (LivePreview.tsx): the page's own draft, or a
  // record it shows. The kit tags the sections for click to edit, so the page stays a page.
  useEffect(() => {
    const onLiveDraft = (e: Event) => {
      const draft = (e as CustomEvent<LiveDraft>).detail;
      if (draft.path === path) setData(draft.data);
      else if (props.adventures.some((a) => a._path === draft.path) || props.alerts.some((a) => a.path === draft.path)) {
        setShared((all) => ({ ...all, [draft.path]: draft.data }));
      } else return;
      e.preventDefault();
    };
    window.addEventListener(DRAFT_EVENT, onLiveDraft);
    return () => window.removeEventListener(DRAFT_EVENT, onLiveDraft);
  }, [path, props.adventures, props.alerts]);

  // Studio selected a section: bring it into view
  useEffect(() => {
    if (!scrollTo.current || selected === null) return;
    scrollTo.current = false;
    document.querySelector(`[data-sc-index="${selected}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selected]);

  const page = useMemo(() => toLandingPage(data, base), [data, base]);
  const lookups: Lookups = useMemo(() => ({
    adventures: new Map(props.adventures.map((a) => {
      const draft = shared[a._path ?? ''];
      return [a._path ?? '', draft ? toAdventures([{ path: a._path ?? '', data: draft }], base)[0] : a];
    })),
    alerts: new Map(props.alerts.map((a) => {
      const draft = shared[a.path];
      return [a.path, draft ? toAlerts([{ path: a.path, data: draft }])[0] : a];
    })),
    notes: props.notes,
    publish: props.publish,
  }), [props.adventures, props.alerts, props.notes, props.publish, shared, base]);
  const composing = studio !== null;
  
  // in Studio a click selects; links and buttons on the page don't navigate
  const selectOn = (index: number | null) => (e: MouseEvent) => {
    if (!composing) return;
    const target = e.target as Element;
    if (target.closest('a')) e.preventDefault();
    select(index);
  };

  return (
    <main className={`landing${composing ? ' sc-composing' : ''}`} data-sc-record={path}>
      <div onClickCapture={composing ? selectOn(null) : undefined}>
        <LandingHero page={page} composing={composing} />
      </div>
      {page.entries.map(([index, section]) => (
        <section
          key={index}
          className={['section', 'landing-section', bandOf(section), composing ? 'sc-frame' : '', selected === index ? 'sc-selected' : ''].filter(Boolean).join(' ')}
          data-sc-index={index}
          onClickCapture={composing ? selectOn(index) : undefined}
        >
          <div className="container">
            <SectionBody section={section} lookups={lookups} composing={composing} />
          </div>
        </section>
      ))}
    </main>
  );
}
