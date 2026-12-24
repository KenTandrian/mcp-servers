import { LANDING_CSS } from './landing-css.js';
import { INDONESIA_MCP_VERSION } from './server.js';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function renderLandingHtml(origin: string): string {
  const mcpUrl = `${origin}/mcp`;
  const configJson = JSON.stringify(
    {
      mcpServers: {
        indonesia: {
          serverUrl: mcpUrl,
        },
      },
    },
    null,
    2,
  );
  const npxCommand = 'npx -y @kentandrian/indonesia-mcp';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>indonesia-mcp</title>
  <meta name="description" content="Free, zero-config MCP server for live Indonesian rail schedules, BMKG weather and earthquakes, Bank Indonesia FX and crypto, local news, and Indonesian cards.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${escapeHtml(origin)}/">
  <meta property="og:title" content="indonesia-mcp — Make your AI actually useful in Indonesia.">
  <meta property="og:description" content="Live train seats &amp; fares (KA Bandara, Whoosh, MRT/LRT), BMKG weather, official BI exchange rates, and local news — one URL, free, no API key.">
  <meta property="og:image" content="${escapeHtml(origin)}/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="indonesia-mcp — Make your AI actually useful in Indonesia.">
  <meta name="twitter:description" content="Live train seats &amp; fares (KA Bandara, Whoosh, MRT/LRT), BMKG weather, official BI exchange rates, and local news — one URL, free, no API key.">
  <meta name="twitter:image" content="${escapeHtml(origin)}/og.png">
  <script>
    (() => {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const sync = (matches) => document.documentElement.classList.toggle('dark', matches);
      sync(mql.matches);
      mql.addEventListener('change', (e) => sync(e.matches));
    })();
  </script>
  <style>${LANDING_CSS}</style>
</head>
<body class="bg-background text-foreground antialiased selection:bg-foreground selection:text-background">
  <main class="mx-auto max-w-2xl px-6 py-14 sm:py-20">
    <header>
      <div class="flex items-center justify-between gap-4">
        <span class="font-mono text-xs text-muted-foreground">indonesia-mcp</span>
        <span class="badge font-mono" data-variant="outline">v${escapeHtml(INDONESIA_MCP_VERSION)}</span>
      </div>
      <h1 class="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
        Make your AI actually useful in Indonesia.
      </h1>
      <p class="mt-3 text-base leading-relaxed text-muted-foreground">
        Live train seats &amp; fares, BMKG weather, official BI exchange rates, local news, and Indonesian card perks — one URL, free, no API key.
      </p>
    </header>

    <section aria-labelledby="setup-heading" class="mt-10 border-t border-border pt-8">
      <h2 id="setup-heading" class="text-sm font-semibold">Connect</h2>

      <div class="tabs mt-4" data-setup-tabs>
        <div role="tablist" aria-label="Connection methods" aria-orientation="horizontal" data-variant="line" class="border-b border-border w-full justify-start">
          <button type="button" role="tab" id="tab-url" aria-selected="true" tabindex="0">Remote URL</button>
          <button type="button" role="tab" id="tab-json" aria-selected="false" tabindex="-1">mcp_config.json</button>
          <button type="button" role="tab" id="tab-npx" aria-selected="false" tabindex="-1">npx (stdio)</button>
        </div>

        <div role="tabpanel" aria-labelledby="tab-url">
          <div class="mt-4 flex items-center justify-between gap-3 rounded-md border border-border bg-muted/40 px-3.5 py-2.5">
            <code id="mcp-url" class="min-w-0 truncate font-mono text-xs sm:text-sm">${escapeHtml(mcpUrl)}</code>
            <button type="button" id="copy-url" class="btn shrink-0 cursor-pointer font-mono" data-variant="outline" data-size="xs">
              Copy
            </button>
          </div>
          <p class="mt-3 text-xs text-muted-foreground">
            Paste into any Streamable HTTP MCP client (Claude, Cursor, Antigravity, ChatGPT). Optional: append <code class="font-mono text-foreground">?modules=transit,weather,finance,news,cards</code> to load a subset. Limited to 30 req/min per IP.
          </p>
        </div>

        <div role="tabpanel" aria-labelledby="tab-json" hidden="until-found">
          <div class="mt-4 overflow-hidden rounded-md border border-border bg-muted/40">
            <div class="flex items-center justify-between border-b border-border px-3.5 py-2">
              <span class="font-mono text-xs text-muted-foreground">mcp_config.json</span>
              <button type="button" id="copy-config" class="btn cursor-pointer font-mono" data-variant="outline" data-size="xs">
                Copy
              </button>
            </div>
            <pre class="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed"><code id="config-code">${escapeHtml(configJson)}</code></pre>
          </div>
          <p class="mt-3 text-xs text-muted-foreground">
            Works out of the box with zero local installs or API keys.
          </p>
        </div>

        <div role="tabpanel" aria-labelledby="tab-npx" hidden="until-found">
          <div class="mt-4 flex items-center justify-between gap-3 rounded-md border border-border bg-muted/40 px-3.5 py-2.5">
            <code id="npx-cmd" class="min-w-0 truncate font-mono text-xs sm:text-sm">${escapeHtml(npxCommand)}</code>
            <button type="button" id="copy-npx" class="btn shrink-0 cursor-pointer font-mono" data-variant="outline" data-size="xs">
              Copy
            </button>
          </div>
          <p class="mt-3 text-xs text-muted-foreground">
            Runs locally over stdio with no rate limits, and unlocks Tokopedia search too (Tokopedia blocks cloud IPs).
          </p>
        </div>
      </div>
    </section>

    <section aria-labelledby="modules-heading" class="mt-10 border-t border-border pt-8">
      <div class="flex items-center gap-2">
        <h2 id="modules-heading" class="text-sm font-semibold">Included tools</h2>
        <span class="badge font-mono tabular-nums" data-variant="secondary">17</span>
      </div>
      <div
        tabindex="0"
        role="region"
        aria-labelledby="modules-caption"
        class="table-wrapper mt-4 overflow-x-auto"
      >
        <table class="table responsive-table">
          <caption id="modules-caption" class="sr-only">Default live modules served by indonesia-mcp</caption>
          <thead>
            <tr>
              <th scope="col" class="pl-0 text-xs text-muted-foreground">Module</th>
              <th scope="col" class="text-xs text-muted-foreground">Live sources</th>
              <th scope="col" class="pr-0 text-end text-xs text-muted-foreground">Tools</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" class="pl-0 align-top font-mono text-xs">transit</th>
              <td class="wrap-cell align-top text-muted-foreground">KA Bandara (Basoetta CGK, YIA, Kualanamu KNO), Whoosh KCIC, MRT Jakarta, LRT Jakarta, LRT Jabodebek — live departures, fares, seats</td>
              <td class="pr-0 text-end align-top font-mono text-xs tabular-nums text-muted-foreground">3</td>
            </tr>
            <tr>
              <th scope="row" class="pl-0 align-top font-mono text-xs">weather</th>
              <td class="wrap-cell align-top text-muted-foreground">BMKG 3-day forecasts, latest and recent earthquakes, ADM4 region lookup</td>
              <td class="pr-0 text-end align-top font-mono text-xs tabular-nums text-muted-foreground">4</td>
            </tr>
            <tr>
              <th scope="row" class="pl-0 align-top font-mono text-xs">finance</th>
              <td class="wrap-cell align-top text-muted-foreground">Bank Indonesia Kurs Transaksi (USD, SGD, JPY, etc.) and Indodax/Pintu IDR crypto prices</td>
              <td class="pr-0 text-end align-top font-mono text-xs tabular-nums text-muted-foreground">3</td>
            </tr>
            <tr>
              <th scope="row" class="pl-0 align-top font-mono text-xs">news</th>
              <td class="wrap-cell align-top text-muted-foreground">CNBC Indonesia, Antara News, and Tempo headlines and keyword search</td>
              <td class="pr-0 text-end align-top font-mono text-xs tabular-nums text-muted-foreground">3</td>
            </tr>
            <tr>
              <th scope="row" class="pl-0 align-top font-mono text-xs">cards</th>
              <td class="wrap-cell align-top text-muted-foreground">Indonesian credit &amp; multi-currency debit cards (Poket Valas, Global Wallet, KrisFlyer, UOB PRIVI) — rewards vs. FX calculator &amp; live BCA/Mandiri promos</td>
              <td class="pr-0 text-end align-top font-mono text-xs tabular-nums text-muted-foreground">4</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="mt-4 text-xs text-muted-foreground">
        Tokopedia search runs locally via <code class="font-mono text-foreground">npx -y @kentandrian/tokopedia-mcp</code> since Tokopedia blocks cloud IPs.
      </p>
    </section>

    <section aria-labelledby="examples-heading" class="mt-10 border-t border-border pt-8">
      <h2 id="examples-heading" class="text-sm font-semibold">Try asking</h2>
      <ul class="mt-3 space-y-2.5 text-sm text-muted-foreground">
        <li class="border-l-2 border-border pl-3">&ldquo;Next KA Bandara from BNI City to Soekarno-Hatta tomorrow afternoon with seat counts.&rdquo;</li>
        <li class="border-l-2 border-border pl-3">&ldquo;Whoosh departures Halim to Padalarang tomorrow morning and ticket prices.&rdquo;</li>
        <li class="border-l-2 border-border pl-3">&ldquo;Compare BCA Poket Valas vs UOB PRIVI Miles for ¥50,000 spend in Tokyo.&rdquo;</li>
      </ul>
    </section>

    <footer class="mt-12 border-t border-border pt-6 text-xs text-muted-foreground">
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono">
        <a href="https://github.com/KenTandrian/mcp-servers" class="underline underline-offset-4 hover:text-foreground">GitHub</a>
        <a href="/health" class="underline underline-offset-4 hover:text-foreground">/health</a>
        <span>MIT License</span>
      </div>
      <p class="mt-3">
        Unofficial open-source project. Not affiliated with BMKG, Bank Indonesia, PT KAI, KCI, KCIC, Railink, MRT Jakarta, LRT Jakarta, or LRT Jabodebek.
      </p>
    </footer>
  </main>

  <script>
    function bindCopy(buttonId, sourceId) {
      const btn = document.getElementById(buttonId);
      const src = document.getElementById(sourceId);
      if (!btn || !src || !navigator.clipboard) return;
      btn.addEventListener('click', async () => {
        await navigator.clipboard.writeText((src.textContent || '').trim());
        btn.textContent = 'Copied';
        setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
      });
    }
    bindCopy('copy-url', 'mcp-url');
    bindCopy('copy-config', 'config-code');
    bindCopy('copy-npx', 'npx-cmd');

    const root = document.querySelector('[data-setup-tabs]');
    if (root) {
      const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
      const panels = Array.from(root.querySelectorAll('[role="tabpanel"]'));

      function activate(target, focus) {
        tabs.forEach((tab, idx) => {
          const selected = tab === target;
          tab.setAttribute('aria-selected', String(selected));
          tab.tabIndex = selected ? 0 : -1;
          const panel = panels[idx];
          if (panel) {
            if (selected) {
              panel.removeAttribute('hidden');
            } else {
              panel.hidden = 'until-found';
            }
          }
        });
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        if (focus) target.focus();
      }

      tabs.forEach((tab, idx) => {
        tab.addEventListener('click', () => activate(tab, false));
        tab.addEventListener('keydown', (e) => {
          let next;
          if (e.key === 'ArrowRight') next = tabs[(idx + 1) % tabs.length];
          else if (e.key === 'ArrowLeft') next = tabs[(idx - 1 + tabs.length) % tabs.length];
          else if (e.key === 'Home') next = tabs[0];
          else if (e.key === 'End') next = tabs[tabs.length - 1];
          if (!next) return;
          e.preventDefault();
          activate(next, true);
        });
      });

      panels.forEach((panel, idx) => {
        panel.addEventListener('beforematch', () => {
          if (tabs[idx]) activate(tabs[idx], false);
        });
      });
    }
  </script>
</body>
</html>`;
}
