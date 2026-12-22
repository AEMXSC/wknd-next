// The ONE place that reads environment configuration. Every other module takes
// the resolved config as input, so pointing the app at another AEM environment
// is a .env change, nothing else.
//
// Server-only values (AEM_PUBLISH / AEM_DAM_ROOT / AEM_TOKEN) are read here and
// never shipped to the browser. The author host is embedded in the Universal
// Editor connection meta tag and is not a secret. The token is only ever
// attached server-side (route handler / server components).

export interface AemConfig {
  /** AEM author origin, no trailing slash. Drives the Universal Editor connection. */
  readonly author: string;
  /** AEM publish origin, no trailing slash. All content reads come from here. */
  readonly publish: string;
  /** DAM folder holding the app's fragment folders (promotions, personas, ...). */
  readonly damRoot: string;
  /** Optional bearer token for a publish tier that is not public; null when public. */
  readonly token: string | null;
  /** Optional Adobe Fonts (Typekit) kit id; null when unset (fonts are self-hosted). */
  readonly fontKit: string | null;
  /**
   * Where content comes from: 'cf' (AEM CS Content Fragments, UE-editable) or
   * 'sc' (AEM EDS / DA structured content, edited in the DA form editor).
   */
  readonly source: ContentSource;
  /** Structured content (sc mode) settings. */
  readonly sc: ScConfig;
}

export type ContentSource = 'cf' | 'sc';
export type ScTier = 'live' | 'preview';

export interface ScConfig {
  /** Structured Content API (query index) origin. */
  readonly api: string;
  /** da-sc origin, which serves one published record by path. */
  readonly daSc: string;
  readonly org: string;
  readonly site: string;
  /** DA folder holding the record folders (hero, personas, ...). */
  readonly root: string;
  /** sc-api query index the records are in (`/<index>.json` of the site); none means the default one. */
  readonly index?: string;
  /** Default tier; ?tier=preview overrides it per request. */
  readonly tier: ScTier;
  /** SC Studio's bridge script, which makes the app editable in Studio's page mode. */
  readonly bridge: string;
  /** The structured content preview kit (da-nx sc-preview v1), for Live Preview in the editor. */
  readonly previewSdk: string;
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

let warned = false;

// Demo defaults for the XSC Showcase instance, so the deployed app renders live
// Content Fragments without any env setup. Override any of these via .env.local
// or the Vercel project env when pointing at another environment.
const DEMO_AUTHOR = 'https://author-p153659-e1614585.adobeaemcloud.com';
const DEMO_PUBLISH = 'https://publish-p153659-e1614585.adobeaemcloud.com';
const DEMO_DAM_ROOT = '/content/dam/wknd-next/en';
const DEMO_SC_API = 'https://sc-api.adobeaem.workers.dev';
const DEMO_DA_SC = 'https://da-sc.adobeaem.workers.dev';
const DEMO_SC_BRIDGE = 'https://main--sc-studio--aemxsc.aem.live/bridge.js';
// The preview kit from da-nx's sclive branch until adobe/da-nx#1174 ships it on
// https://da.live/nx/public/sc-preview/v1/index.js; then set SC_PREVIEW_SDK to that.
const DEMO_PREVIEW_SDK = 'https://sclive--da-nx--adobe.aem.live/nx/public/sc-preview/v1/index.js';

function env(name: string, fallback: string): string {
  return stripTrailingSlash(process.env[name]?.trim() ?? '') || fallback;
}

/**
 * Resolve the AEM configuration from the environment. Returns a frozen object
 * so callers cannot mutate shared config (immutability by default).
 */
export function getAemConfig(): AemConfig {
  const author = stripTrailingSlash(process.env.AEM_AUTHOR?.trim() ?? '') || DEMO_AUTHOR;
  const publish = stripTrailingSlash(process.env.AEM_PUBLISH?.trim() ?? '') || DEMO_PUBLISH;
  const damRoot = stripTrailingSlash(process.env.AEM_DAM_ROOT?.trim() ?? '') || DEMO_DAM_ROOT;
  const token = process.env.AEM_TOKEN?.trim() || null;
  const fontKit = process.env.NEXT_PUBLIC_FONT_KIT?.trim() || null;

  if (!warned && (!publish || !damRoot)) {
    // Fail loud, once, in server logs. Missing config is the most common
    // first-run mistake; a clear message beats a confusing 404 downstream.
    console.warn(
      '[aem-config] AEM_PUBLISH and/or AEM_DAM_ROOT are not set. '
        + 'Copy .env.example to .env.local and fill them in.',
    );
    warned = true;
  }

  const source: ContentSource = process.env.CONTENT_SOURCE?.trim() === 'sc' ? 'sc' : 'cf';
  const sc: ScConfig = Object.freeze({
    api: env('AEM_SC_API', DEMO_SC_API),
    daSc: env('AEM_DA_SC', DEMO_DA_SC),
    org: env('AEM_ORG', 'aemxsc'),
    site: env('AEM_SITE', 'wknd-adventures'),
    root: env('AEM_SC_ROOT', '/wknd-next'),
    tier: process.env.AEM_SC_TIER?.trim() === 'preview' ? 'preview' : 'live',
    bridge: env('SC_BRIDGE_URL', DEMO_SC_BRIDGE),
    previewSdk: env('SC_PREVIEW_SDK', DEMO_PREVIEW_SDK),
  });

  return Object.freeze({ author, publish, damRoot, token, fontKit, source, sc });
}
