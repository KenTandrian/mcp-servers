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

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>indonesia-mcp</title>
  <meta name="description" content="Free, zero-config MCP server for live Indonesian rail schedules, BMKG weather and earthquakes, Bank Indonesia FX and crypto, and local news.">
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
  <style>${LANDING_CSS}</style>
</head>
<body class="bg-white text-neutral-900 antialiased selection:bg-neutral-900 selection:text-white dark:bg-neutral-950 dark:text-neutral-100 dark:selection:bg-neutral-100 dark:selection:text-neutral-950">
  <main class="mx-auto max-w-2xl px-6 py-14 sm:py-20">
    <header>
      <div class="flex items-baseline justify-between gap-4 font-mono text-xs text-neutral-500 dark:text-neutral-400">
        <span>indonesia-mcp</span>
        <span>v${escapeHtml(INDONESIA_MCP_VERSION)}</span>
      </div>
      <h1 class="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
        Make your AI actually useful in Indonesia.
      </h1>
      <p class="mt-3 text-base leading-relaxed text-neutral-600 dark:text-neutral-400">
        Live train seats &amp; fares, BMKG weather, official BI exchange rates, and local news — one URL, free, no API key.
      </p>
    </header>

    <section aria-labelledby="setup-heading" class="mt-10 border-t border-neutral-200 pt-8 dark:border-neutral-800">
      <div class="flex items-baseline justify-between gap-4">
        <h2 id="setup-heading" class="text-sm font-semibold">Endpoint</h2>
        <button
          type="button"
          id="copy-url"
          class="cursor-pointer font-mono text-xs text-neutral-500 underline underline-offset-4 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
        >
          Copy URL
        </button>
      </div>
      <p class="mt-2 font-mono text-sm text-neutral-900 dark:text-neutral-100" id="mcp-url">${escapeHtml(mcpUrl)}</p>

      <div class="mt-6 flex items-baseline justify-between gap-4">
        <span class="font-mono text-xs text-neutral-500 dark:text-neutral-400">mcp_config.json</span>
        <button
          type="button"
          id="copy-config"
          class="cursor-pointer font-mono text-xs text-neutral-500 underline underline-offset-4 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
        >
          Copy JSON
        </button>
      </div>
      <pre class="mt-2 overflow-x-auto bg-neutral-100 p-4 font-mono text-xs leading-relaxed text-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"><code id="config-code">${escapeHtml(configJson)}</code></pre>
      <p class="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
        Optional: append <code class="font-mono text-neutral-800 dark:text-neutral-200">?modules=transit,weather,finance,news,cards</code> to load a subset. Limited to 30 req/min per IP.
      </p>
    </section>

    <section aria-labelledby="modules-heading" class="mt-10 border-t border-neutral-200 pt-8 dark:border-neutral-800">
      <h2 id="modules-heading" class="text-sm font-semibold">Included tools (17)</h2>
      <div
        tabindex="0"
        role="region"
        aria-labelledby="modules-caption"
        class="table-wrapper mt-4 overflow-x-auto"
      >
        <table class="responsive-table w-full border-collapse text-left text-sm">
          <caption id="modules-caption" class="sr-only">Default live modules served by indonesia-mcp</caption>
          <thead>
            <tr class="border-b border-neutral-200 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
              <th scope="col" class="py-2 pr-4 font-medium">Module</th>
              <th scope="col" class="py-2 pr-4 font-medium">Live sources</th>
              <th scope="col" class="py-2 text-right font-medium">Tools</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-200 dark:divide-neutral-800">
            <tr>
              <th scope="row" class="whitespace-nowrap py-3 pr-4 align-top font-mono text-xs font-medium">transit</th>
              <td class="py-3 pr-4 align-top text-neutral-600 dark:text-neutral-400">KA Bandara (Basoetta CGK, YIA, Kualanamu KNO), Whoosh KCIC, MRT Jakarta, LRT Jakarta — live departures, fares, seats</td>
              <td class="py-3 text-right align-top font-mono text-xs tabular-nums text-neutral-500 dark:text-neutral-400">3</td>
            </tr>
            <tr>
              <th scope="row" class="whitespace-nowrap py-3 pr-4 align-top font-mono text-xs font-medium">weather</th>
              <td class="py-3 pr-4 align-top text-neutral-600 dark:text-neutral-400">BMKG 3-day forecasts, latest and recent earthquakes, ADM4 region lookup</td>
              <td class="py-3 text-right align-top font-mono text-xs tabular-nums text-neutral-500 dark:text-neutral-400">4</td>
            </tr>
            <tr>
              <th scope="row" class="whitespace-nowrap py-3 pr-4 align-top font-mono text-xs font-medium">finance</th>
              <td class="py-3 pr-4 align-top text-neutral-600 dark:text-neutral-400">Bank Indonesia Kurs Transaksi (USD, SGD, JPY, etc.) and Indodax/Pintu IDR crypto prices</td>
              <td class="py-3 text-right align-top font-mono text-xs tabular-nums text-neutral-500 dark:text-neutral-400">3</td>
            </tr>
            <tr>
              <th scope="row" class="whitespace-nowrap py-3 pr-4 align-top font-mono text-xs font-medium">news</th>
              <td class="py-3 pr-4 align-top text-neutral-600 dark:text-neutral-400">CNBC Indonesia, Antara News, and Tempo headlines and keyword search</td>
              <td class="py-3 text-right align-top font-mono text-xs tabular-nums text-neutral-500 dark:text-neutral-400">3</td>
            </tr>
            <tr>
              <th scope="row" class="whitespace-nowrap py-3 pr-4 align-top font-mono text-xs font-medium">cards</th>
              <td class="py-3 pr-4 align-top text-neutral-600 dark:text-neutral-400">Indonesian credit &amp; multi-currency debit cards (Poket Valas, Global Wallet, KrisFlyer, UOB PRIVI) — rewards vs. FX calculator &amp; live BCA/Mandiri promos</td>
              <td class="py-3 text-right align-top font-mono text-xs tabular-nums text-neutral-500 dark:text-neutral-400">4</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="mt-4 text-xs text-neutral-500 dark:text-neutral-400">
        Tokopedia search runs locally via <code class="font-mono text-neutral-800 dark:text-neutral-200">npx -y @kentandrian/tokopedia-mcp</code> since Tokopedia blocks cloud IPs.
      </p>
    </section>

    <section aria-labelledby="examples-heading" class="mt-10 border-t border-neutral-200 pt-8 dark:border-neutral-800">
      <h2 id="examples-heading" class="text-sm font-semibold">Try asking</h2>
      <ul class="mt-3 space-y-2 text-sm text-neutral-600 dark:text-neutral-400">
        <li>&ldquo;Next KA Bandara from BNI City to Soekarno-Hatta tomorrow afternoon with seat counts.&rdquo;</li>
        <li>&ldquo;Whoosh departures Halim to Padalarang tomorrow morning and ticket prices.&rdquo;</li>
        <li>&ldquo;Today&rsquo;s official Bank Indonesia USD/IDR rate and latest BMKG earthquake.&rdquo;</li>
      </ul>
    </section>

    <footer class="mt-12 border-t border-neutral-200 pt-6 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
      <div class="flex flex-wrap gap-x-5 gap-y-2 font-mono">
        <a href="https://github.com/KenTandrian/mcp-servers" class="underline underline-offset-4 hover:text-neutral-900 dark:hover:text-neutral-100">GitHub</a>
        <a href="/health" class="underline underline-offset-4 hover:text-neutral-900 dark:hover:text-neutral-100">/health</a>
        <span>MIT License</span>
      </div>
      <p class="mt-3 text-neutral-500 dark:text-neutral-400">
        Unofficial open-source project. Not affiliated with BMKG, Bank Indonesia, PT KAI, KCI, KCIC, Railink, MRT Jakarta, or LRT Jakarta.
      </p>
    </footer>
  </main>

  <script>
    function bindCopy(buttonId, sourceId, label) {
      const btn = document.getElementById(buttonId);
      const src = document.getElementById(sourceId);
      if (!btn || !src || !navigator.clipboard) return;
      btn.addEventListener('click', async () => {
        await navigator.clipboard.writeText((src.textContent || '').trim());
        btn.textContent = 'Copied';
        setTimeout(() => { btn.textContent = label; }, 1500);
      });
    }
    bindCopy('copy-url', 'mcp-url', 'Copy URL');
    bindCopy('copy-config', 'config-code', 'Copy JSON');
  </script>
</body>
</html>`;
}
