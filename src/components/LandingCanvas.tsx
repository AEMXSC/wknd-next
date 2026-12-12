'use client';

import {
  useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent,
} from 'react';
import type { Article, Offer } from '@/lib/aem-client';
import type { AlertCF } from '@/lib/cf-delivery';
import { SECTION_MODELS, titleOf, toLandingPage } from '@/lib/landing';
import { isStudioFrame, readDraft } from '@/lib/studio-drafts';
import { toAdventures, toAlerts } from '@/lib/sc-map';
import { LandingHero, SectionBody, bandOf, type Lookups } from './LandingSections';

// A WKND landing page, and SC Studio's canvas for it. Outside Studio it's just the page.
// Framed by Studio on the preview tier, it shows the author's draft as they type and lets them
// compose the page here, as Contentful Studio and Contentstack Visual Builder do:
//   select a section (Studio shows only its fields), move, delete, "+" to insert at a place,
//   drop a component dragged from Studio's palette.
// Every change is a message to Studio, which applies it to the record (validated, saved,
// undoable) and sends the draft back; this page never writes content itself.
//   page -> Studio  structured-content-action { path, pointer, action, from, to, variant }
//                   structured-content-select { path, pointer, index }  (null: the page)
//   Studio -> page  structured-content (draft), -focus { pointer, index }, -drag { variant }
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

type Drop = { readonly at: number; readonly mark: string } | null;

export default function LandingCanvas(props: Props) {
  const { path, org, site, base } = props;
  const [data, setData] = useState(props.data);
  const [studio, setStudio] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [incoming, setIncoming] = useState<number | null>(null); // a component dragged from Studio
  const [menuAt, setMenuAt] = useState<number | null>(null); // "+" menu open for this position
  const [drop, setDrop] = useState<Drop>(null);
  // drafts of records this page references, edited in Studio's rail: path -> data
  const [shared, setShared] = useState<Readonly<Record<string, Readonly<Record<string, unknown>>>>>({});
  const studioRef = useRef<string | null>(null);
  const dragged = useRef(-1);
  const scrollTo = useRef(false);

  // outside Studio a refresh (LiveRefresh) replaces the page; inside, drafts own it
  useEffect(() => { if (!studioRef.current) setData(props.data); }, [props.data]);

  const post = useCallback((message: Record<string, unknown>) => {
    if (studioRef.current) window.parent.postMessage({ ...message, path, pointer: POINTER }, studioRef.current);
  }, [path]);
  const act = (message: Record<string, unknown>) => post({ type: 'structured-content-action', ...message });
  const select = (index: number | null) => {
    setSelected(index);
    post({ type: 'structured-content-select', index });
  };

  useEffect(() => {
    if (window.parent === window) return undefined;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent || !isStudioFrame(e.origin, window.location.origin)) return;
      const m = e.data as { type?: string; pointer?: string; index?: unknown; variant?: unknown };
      if (m?.type === 'structured-content-focus' && e.origin === studioRef.current && m.pointer === POINTER) {
        if (m.index === null || Number.isInteger(m.index)) {
          scrollTo.current = true;
          setSelected(m.index as number | null);
        }
        return;
      }
      if (m?.type === 'structured-content-drag' && e.origin === studioRef.current) {
        setIncoming(Number.isInteger(m.variant) ? m.variant as number : null);
        if (!Number.isInteger(m.variant)) setDrop(null);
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

  // Studio selected a section: bring it into view
  useEffect(() => {
    if (!scrollTo.current || selected === null) return;
    scrollTo.current = false;
    document.querySelector(`[data-sc-index="${selected}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selected]);

  // an open "+" menu closes on a click elsewhere or Escape
  useEffect(() => {
    if (menuAt === null) return undefined;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e.target instanceof Element && e.target.closest('.sc-menu')) return;
      setMenuAt(null);
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', close);
    };
  }, [menuAt]);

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
  const count = Array.isArray(data.sections) ? data.sections.length : 0;

  /** Where a drag over this section would land: above or below it, by the pointer's half. */
  const placeOf = (e: DragEvent, index: number) => {
    const box = e.currentTarget.getBoundingClientRect();
    const after = e.clientY > box.top + box.height / 2;
    return { at: index + Number(after), mark: `${index}-${after ? 'after' : 'before'}` };
  };
  const onDragOver = (e: DragEvent, index: number) => {
    if (incoming === null && dragged.current < 0) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = incoming !== null ? 'copy' : 'move';
    setDrop(placeOf(e, index));
  };
  const onDrop = (e: DragEvent, index: number) => {
    e.preventDefault();
    const { at } = placeOf(e, index);
    if (incoming !== null) act({ action: 'add', to: at, variant: incoming });
    else if (dragged.current >= 0) {
      const from = dragged.current;
      const to = Math.min(at > from ? at - 1 : at, count - 1); // the list shifts once it's out
      if (to !== from) act({ action: 'move', from, to });
    }
    dragged.current = -1;
    setDrop(null);
  };

  const menu = (at: number, where: 'before' | 'after') => (menuAt === at ? (
    <div className={`sc-menu sc-menu--${where}`} role="menu">
      <p className="sc-menu-title">Add a component</p>
      {SECTION_MODELS.map((m, variant) => (
        <button
          key={m.type}
          type="button"
          role="menuitem"
          className="sc-menu-item"
          onClick={() => { setMenuAt(null); act({ action: 'add', to: at, variant }); }}
        >
          {m.title}
        </button>
      ))}
    </div>
  ) : null);
  const plus = (at: number, where: 'before' | 'after') => (
    <button
      type="button"
      className={`sc-insert sc-insert--${where}`}
      aria-label={`Add a component ${where} this one`}
      title={`Add a component ${where} this one`}
      onClick={(e) => { e.stopPropagation(); setMenuAt(menuAt === at ? null : at); }}
    >
      +
    </button>
  );
  const tool = (label: string, title: string, run: () => void, disabled = false) => (
    <button type="button" className="sc-tool" aria-label={title} title={title} disabled={disabled} onClick={(e) => { e.stopPropagation(); run(); }}>{label}</button>
  );
  // in Studio a click selects; links and buttons on the page don't navigate
  const selectOn = (index: number | null) => (e: MouseEvent) => {
    if (!composing) return;
    const target = e.target as Element;
    if (target.closest('.sc-toolbar, .sc-insert, .sc-menu')) return; // Studio's own tools act
    if (target.closest('a')) e.preventDefault();
    select(index);
  };

  return (
    <main className={`landing${composing ? ' sc-composing' : ''}${incoming !== null ? ' sc-incoming' : ''}`} data-sc-record={path}>
      <div onClickCapture={composing ? selectOn(null) : undefined}>
        <LandingHero page={page} composing={composing} />
      </div>
      {page.entries.map(([index, section], n) => {
        const name = titleOf(section.type);
        const cls = [
          'section', 'landing-section', bandOf(section),
          composing ? 'sc-frame' : '',
          selected === index ? 'sc-selected' : '',
          drop?.mark === `${index}-before` ? 'sc-drop-before' : '',
          drop?.mark === `${index}-after` ? 'sc-drop-after' : '',
        ].filter(Boolean).join(' ');
        return (
          <section
            key={index}
            className={cls}
            data-sc-index={index}
            draggable={composing}
            onClickCapture={composing ? selectOn(index) : undefined}
            onDragStart={composing ? (e) => { dragged.current = index; e.dataTransfer.effectAllowed = 'move'; } : undefined}
            onDragEnd={composing ? () => { dragged.current = -1; setDrop(null); } : undefined}
            onDragOver={composing ? (e) => onDragOver(e, index) : undefined}
            onDragLeave={composing ? () => setDrop(null) : undefined}
            onDrop={composing ? (e) => onDrop(e, index) : undefined}
          >
            {composing ? (
              <>
                <div className="sc-toolbar">
                  <span className="sc-handle" aria-hidden="true">⠿</span>
                  <span className="sc-label">{name}</span>
                  {tool('↑', `Move up: ${name}`, () => act({ action: 'move', from: index, to: index - 1 }), n === 0)}
                  {tool('↓', `Move down: ${name}`, () => act({ action: 'move', from: index, to: index + 1 }), n === page.entries.length - 1)}
                  {tool('Delete', `Delete: ${name}`, () => act({ action: 'remove', from: index }))}
                </div>
                {plus(index, 'before')}
                {plus(index + 1, 'after')}
                {menu(index, 'before')}
                {n === page.entries.length - 1 ? menu(index + 1, 'after') : null}
              </>
            ) : null}
            <div className="container">
              <SectionBody section={section} lookups={lookups} composing={composing} />
            </div>
          </section>
        );
      })}
      {composing ? (
        <section
          className={`section landing-add${count ? '' : ' landing-add--blank'}${drop?.mark === 'end' ? ' sc-drop-end' : ''}`}
          onDragOver={(e) => { if (incoming === null) return; e.preventDefault(); setDrop({ at: count, mark: 'end' }); }}
          onDragLeave={() => setDrop(null)}
          onDrop={(e) => { e.preventDefault(); if (incoming !== null) act({ action: 'add', to: count, variant: incoming }); setDrop(null); }}
        >
          <div className="container">
            {count ? null : (
              <>
                <h2 className="h3-heading">Blank canvas</h2>
                <p className="paragraph-lg utility-text-secondary">Drag a component here from the left, or pick one. The app draws it in the WKND style; you fill it in.</p>
              </>
            )}
            <div className="landing-choices">
              {SECTION_MODELS.map((m, variant) => (
                <button key={m.type} type="button" className="landing-choice" onClick={() => act({ action: 'add', to: count, variant })}>+ {m.title}</button>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
