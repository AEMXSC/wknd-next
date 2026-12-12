import { imageUrl, type Article, type Offer } from '@/lib/aem-client';
import type { AlertCF } from '@/lib/cf-delivery';
import type { LandingPage, Section } from '@/lib/landing';
import InsightsGrid from './InsightsGrid';

// The landing page's components, drawn with the WKND site's own classes (hero-section,
// featured-article, article-card, alert, inverse-section). The model says which components
// a page has and in what order; this file is how each one looks. While composing in SC
// Studio, an empty field shows what to fill in instead of nothing.

export interface Lookups {
  readonly adventures: ReadonlyMap<string, Offer>;
  readonly alerts: ReadonlyMap<string, AlertCF>;
  readonly notes: readonly Article[];
  readonly publish: string;
}

/** Text, or in Studio a hint where it's still empty. */
const Fill = ({ text, hint, composing }: { text: string; hint: string; composing: boolean }) => (
  text ? <>{text}</> : composing ? <span className="landing-hint">{hint}</span> : null
);

export function LandingHero({ page, composing }: { page: LandingPage; composing: boolean }) {
  return (
    <section className={`hero-section landing-hero${page.image ? '' : ' landing-hero--plain'}`}>
      {page.image ? (
        <div className="hero-bg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={page.image} alt={page.imageAlt} width={1280} height={853} fetchPriority="high" />
          <div className="overlay" />
        </div>
      ) : null}
      <div className="hero-content">
        <div className="container">
          <div className="hero-content-inner">
            {page.tag ? <span className="tag">{page.tag}</span> : null}
            <h1 className="hero-title"><Fill text={page.title} hint="Page title" composing={composing} /></h1>
            {page.intro || composing ? <p className="hero-lead paragraph-xl"><Fill text={page.intro} hint="Intro" composing={composing} /></p> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function Adventure({ section, lookups, composing }: { section: Extract<Section, { type: 'adventure' }>; lookups: Lookups; composing: boolean }) {
  const o = lookups.adventures.get(section.adventure);
  if (!o) return composing ? <p className="landing-hint landing-empty">Pick an adventure for this section.</p> : null;
  const cta = (cls: string) => (
    <a className={cls} href={o.ctaUrl || '#book'} target={o.ctaUrl ? '_blank' : undefined} rel={o.ctaUrl ? 'noopener' : undefined}>{o.callToAction}</a>
  );
  if (section.layout === 'featured') {
    const img = imageUrl(o.heroImage, lookups.publish, 1200);
    return (
      <article className="featured-article adv-featured">
        {img ? (
          <div className="featured-article-image">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img} alt={o.heroImage?.alt || o.headline || ''} width={1280} height={853} />
          </div>
        ) : null}
        <div className="adv-featured-body">
          {o.pretitle ? <span className="tag">{o.pretitle}</span> : null}
          <h2 className="h2-heading">{o.headline}</h2>
          <div className="cf-rich paragraph-lg utility-text-secondary" dangerouslySetInnerHTML={{ __html: o.detail?.html ?? '' }} />
          <div className="button-group">{cta('accent-button')}</div>
        </div>
      </article>
    );
  }
  const img = imageUrl(o.heroImage, lookups.publish, 800);
  return (
    <article className="article-card landing-card">
      {img ? (
        <div className="article-card-image">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt={o.heroImage?.alt || o.headline || ''} width={1280} height={853} loading="lazy" />
        </div>
      ) : null}
      <div className="article-card-body">
        {o.pretitle ? <div><span className="tag">{o.pretitle}</span></div> : null}
        <h3 className="h4-heading">{o.headline}</h3>
        <div className="cf-rich paragraph-sm utility-text-secondary" dangerouslySetInnerHTML={{ __html: o.detail?.html ?? '' }} />
        <div>{cta('text-button')}</div>
      </div>
    </article>
  );
}

function Alert({ section, lookups, composing }: { section: Extract<Section, { type: 'alert' }>; lookups: Lookups; composing: boolean }) {
  const a = lookups.alerts.get(section.alert);
  if (!a) return composing ? <p className="landing-hint landing-empty">Pick a trail alert for this section.</p> : null;
  return (
    <div className="alert landing-alert">
      <span className="alert-icon" aria-hidden="true">!</span>
      <div>
        <h3 className="alert-title">{a.title}</h3>
        {/* escaped by textToHtml in sc-map */}
        <div className="alert-body" dangerouslySetInnerHTML={{ __html: a.bodyHtml }} />
      </div>
    </div>
  );
}

/** One section's content; the section element around it is the canvas's. */
export function SectionBody({ section, lookups, composing }: { section: Section; lookups: Lookups; composing: boolean }) {
  switch (section.type) {
    case 'adventure': return <Adventure section={section} lookups={lookups} composing={composing} />;
    case 'alert': return <Alert section={section} lookups={lookups} composing={composing} />;
    case 'fieldNotes':
      return (
        <>
          <div className="section-heading"><h2 className="h2-heading">{section.heading}</h2></div>
          <InsightsGrid articles={lookups.notes.slice(0, section.count)} editable={false} />
        </>
      );
    case 'stat':
      return (
        <div className="landing-stat">
          <strong><Fill text={section.value} hint="Value" composing={composing} /></strong>
          <span><Fill text={section.label} hint="Label" composing={composing} /></span>
        </div>
      );
    case 'quote':
      return (
        <blockquote className="landing-quote">
          <p><Fill text={section.quote} hint="Quote" composing={composing} /></p>
          {section.attribution ? <cite>{section.attribution}</cite> : null}
        </blockquote>
      );
    case 'cta':
      return (
        <div className="landing-cta">
          <div>
            <h2 className="h2-heading"><Fill text={section.heading} hint="Heading" composing={composing} /></h2>
            {section.text ? <p className="paragraph-lg">{section.text}</p> : null}
          </div>
          {section.buttonLabel || composing ? (
            <a className="accent-button" href={section.buttonUrl || '#'}>
              <Fill text={section.buttonLabel} hint="Button label" composing={composing} />
            </a>
          ) : null}
        </div>
      );
    default: return null;
  }
}

/** Sections that sit on the darker band, as the site alternates them. */
export const bandOf = (section: Section): string => ({
  fieldNotes: 'secondary-section', cta: 'inverse-section', quote: 'secondary-section',
} as Record<string, string>)[section.type] ?? '';
