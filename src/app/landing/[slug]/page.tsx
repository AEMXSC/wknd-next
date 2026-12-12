import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getAemConfig, type ScTier } from '@/lib/aem-config';
import type { Article, Offer } from '@/lib/aem-client';
import type { AlertCF } from '@/lib/cf-delivery';
import { contentLoaders } from '@/lib/content';
import { getRecord } from '@/lib/sc-delivery';
import { isSlug, toLandingPage } from '@/lib/landing';
import { contentBase } from '@/lib/sc-image';
import Masthead from '@/components/Masthead';
import SiteFooter from '@/components/SiteFooter';
import LiveRefresh from '@/components/LiveRefresh';
import LandingCanvas from '@/components/LandingCanvas';

// /landing/<slug>: a WKND landing page, a record of the wknd-landing-page model under
// <root>/landing-pages/ (sc mode only). Authors compose it in SC Studio from the components
// the model allows; the referenced adventures, alerts and field notes are read here so a
// draft that picks another one shows it at once.
//   ?tier=preview   the previewed record (and, in Studio, the author's live draft)
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ tier?: string }> };

async function load({ params, searchParams }: Params) {
  const config = getAemConfig();
  const [{ slug }, { tier: t }] = await Promise.all([params, searchParams]);
  if (config.source !== 'sc' || !isSlug(slug)) notFound();
  const tier: ScTier = t === 'preview' || t === 'live' ? t : config.sc.tier;
  const path = `${config.sc.root}/landing-pages/${slug}`;
  const record = await getRecord(config.sc, tier, path);
  if (!record || record.metadata?.schemaName !== 'wknd-landing-page') notFound();
  return { config, tier, path, record };
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const { config, record, tier } = await load(props);
  const page = toLandingPage(record.data, contentBase(config.sc.org, config.sc.site, tier));
  return {
    title: `${page.title || 'Landing page'} | WKND`,
    description: page.intro || undefined,
    robots: tier === 'preview' ? { index: false } : undefined,
  };
}

export default async function Landing(props: Params) {
  const { config, tier, path, record } = await load(props);
  const loaders = contentLoaders(config, tier);
  const safe = <T,>(p: Promise<T>, fallback: T) => p.catch((err) => {
    console.error('[landing] lookup failed:', err);
    return fallback;
  });
  const [adventures, alerts, notes] = await Promise.all([
    safe<readonly Offer[]>(loaders.adventures(), []),
    safe<readonly AlertCF[]>(loaders.alerts(), []),
    safe<readonly Article[]>(loaders.fieldNotes(), []),
  ]);
  return (
    <>
      <LiveRefresh />
      <Masthead name="Explorer" initials="E" liveLabel="Live from AEM EDS" />
      <LandingCanvas
        path={path}
        org={config.sc.org}
        site={config.sc.site}
        data={record.data ?? {}}
        adventures={adventures}
        alerts={alerts}
        notes={notes}
        publish={config.publish}
        base={contentBase(config.sc.org, config.sc.site, tier)}
      />
      <SiteFooter editable={false} />
    </>
  );
}
