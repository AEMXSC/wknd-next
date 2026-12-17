// Which DA site a request reads in sc mode. The deploy sets the default (AEM_ORG, AEM_SITE); a
// channel URL can name another, as ?cf=/{org}/{site}{path} (the record path still starts with the
// site's root, /wknd-next) or as ?org={org}&site={site} (landing pages, which carry no path).
// Content Fragment mode (cf) is untouched: its ?cf= is a DAM path.
//
// A channel URL can also name the sc-api query index the records are in, ?index=<name>. A Helix 6
// site needs one: its default index is built from sitemap.json, which lists the pages and not the
// records. Without it, sc-api uses the default index.
import type { AemConfig } from './aem-config';

// an AEM org or site name: it goes into the sc-api and da-sc URLs, so nothing else gets through
const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
const isName = (v: unknown): v is string => typeof v === 'string' && NAME.test(v);

// an sc-api index name (sc-api's own rule), without .json
const INDEX = /^[a-z0-9_-]{1,64}$/;

export interface SiteQuery { cf?: string; org?: string; site?: string; index?: string }

/** The config with the query index a request names, if it is a valid index name. */
export function withIndex(config: AemConfig, index: unknown): AemConfig {
  const name = typeof index === 'string' ? index.replace(/\.json$/, '') : '';
  return INDEX.test(name) ? { ...config, sc: { ...config.sc, index: name } } : config;
}

/** The config for this request's site, and ?cf= without its org/site. */
export function forSite(config: AemConfig, query: SiteQuery): { config: AemConfig; cf?: string } {
  const cf = typeof query.cf === 'string' ? query.cf : undefined;
  if (config.source !== 'sc') return { config, cf };
  const { sc } = withIndex(config, query.index);
  const withSite = (org: string, site: string) => ({ ...config, sc: { ...sc, org, site } });
  if (cf?.startsWith('/') && !cf.startsWith(`${sc.root}/`)) {
    const [, org, site, ...rest] = cf.split('/');
    const path = `/${rest.join('/')}`;
    if (isName(org) && isName(site) && path.startsWith(`${sc.root}/`)) return { config: withSite(org, site), cf: path };
  }
  if (isName(query.org) && isName(query.site)) return { config: withSite(query.org, query.site), cf };
  return { config: { ...config, sc }, cf };
}
