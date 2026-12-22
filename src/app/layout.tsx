import type { Metadata } from 'next';
import { getAemConfig } from '@/lib/aem-config';
import { bridgeProps } from '@/lib/studio-drafts';
import LivePreview from '@/components/LivePreview';
import './globals.css';

// The Universal Editor connection is injected here, in the root layout, so it
// applies to every route. Two pieces, matching the proven NYL wiring:
//   1. <meta name="urn:adobe:aue:system:aemconnection" content="aem:<author>">
//   2. the UE cors.js script.
// Emitted whenever an author origin is configured (which it always is via the
// demo default), so the editor can complete its handshake the same way the NYL
// app does. cors.js only activates inside the Universal Editor iframe.

// Each SC Studio trusts only its own bridge, so load the one from the Studio framing the app:
// adobe-rnd/aem-apps (where Studio is moving, PR #102), else `fallback` (AEMXSC/sc-studio).
// Nothing outside a frame.
const loadBridge = (fallback: string) => `(function(){if(window.self===window.top)return;var o='';try{o=new URL(document.referrer).origin}catch(e){}
var m=/^https:\\/\\/([a-z0-9-]+)--aem-apps--adobe-rnd\\./.exec(o);var s=document.createElement('script');s.defer=true;
s.src=m?'https://'+m[1]+'--aem-apps--adobe-rnd.aem.page/tools/apps/sc-studio/bridge.js':${JSON.stringify(fallback)};
document.head.appendChild(s);})();`;

// The page names the DA site for SC Studio when a request reads another one (lib/sc-site.ts).
export async function generateMetadata(): Promise<Metadata> {
  const { author, source, sc } = getAemConfig();
  const other: Record<string, string> = {};
  // Structured content (sc mode) is edited in SC Studio, not UE. Studio's page mode
  // reads this meta to know which DA site the records come from.
  if (author && source === 'cf') {
    other['urn:adobe:aue:system:aemconnection'] = `aem:${author}`;
  }
  if (source === 'sc') {
    other['sc:site'] = `${sc.org}/${sc.site}`;
  }
  return {
    title: 'WKND — My Trip',
    description:
      'A headless WKND trip-companion app: personalized hero, adventures, field notes '
      + 'and trail alerts delivered from AEM Content Fragments, editable in Universal Editor.',
    other,
  };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { author, fontKit, source, sc } = getAemConfig();
  const ueActive = Boolean(author) && source === 'cf';
  const studioActive = source === 'sc';

  return (
    <html lang="en">
      <head>
        {/* The WKND Adventures site stylesheet, copied verbatim from the
            AEMXSC/wknd-adventures EDS repo (styles/wknd-shared.css), so the app
            uses the brand's real tokens, type, buttons, cards and nav. App-only
            pieces live in globals.css on top of it. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/styles/wknd-shared.css" />
        {fontKit ? (
          <link rel="stylesheet" href={`https://use.typekit.net/${fontKit}.css`} />
        ) : null}
        {/* Universal Editor CORS helper, in <head> like the NYL app so the
            editor handshake completes. Inert outside the UE iframe. */}
        {ueActive ? (
          <script src="https://universal-editor-service.adobe.io/cors.js" async />
        ) : null}
        {/* SC Studio page mode (sc mode): click to edit records in place. The config
            maps the components' CF-named markers to record fields. Inert outside
            Studio's frame. */}
        {studioActive ? (
          <>
            <script
              id="sc-bridge-config"
              type="application/json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify({ props: bridgeProps() }) }}
            />
            <script dangerouslySetInnerHTML={{ __html: loadBridge(sc.bridge) }} />
          </>
        ) : null}
      </head>
      <body>
        {children}
        {/* Live Preview in the structured content editor (sc mode): the author's draft and
            click to edit. Loads nothing outside the editor's frame. */}
        {studioActive ? <LivePreview sdk={sc.previewSdk} /> : null}
      </body>
    </html>
  );
}
