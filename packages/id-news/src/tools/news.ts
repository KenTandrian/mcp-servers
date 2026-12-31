import { textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { NEWS_FEEDS, type NewsCategory, type NewsSource, selectFeeds } from '../feeds.ts';
import { fetchFeed, type NewsArticle } from '../rss.ts';

function truncateSummary(text: string, maxLen = 220): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3)}...`;
}

/**
 * Fetch, deduplicate, and sort articles across all matching feeds.
 */
async function fetchCombinedArticles(
  source?: NewsSource,
  category?: NewsCategory,
): Promise<NewsArticle[]> {
  const feeds = selectFeeds(source, category);
  if (feeds.length === 0) return [];

  const settled = await Promise.allSettled(feeds.map((feed) => fetchFeed(feed)));
  const seenLinks = new Set<string>();
  const articles: NewsArticle[] = [];

  for (const outcome of settled) {
    if (outcome.status !== 'fulfilled') continue;
    for (const item of outcome.value) {
      if (seenLinks.has(item.link)) continue;
      seenLinks.add(item.link);
      articles.push(item);
    }
  }

  articles.sort((a, b) => b.timestamp - a.timestamp);
  return articles;
}

/**
 * Filter articles by a case-insensitive keyword in title or summary.
 */
export function filterArticlesByKeyword(articles: NewsArticle[], query: string): NewsArticle[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return articles;
  return articles.filter(
    (a) => a.title.toLowerCase().includes(needle) || a.summary.toLowerCase().includes(needle),
  );
}

/**
 * Format a list of news articles into readable markdown.
 */
export function formatNewsDigest(title: string, articles: NewsArticle[], limit: number): string {
  const shown = articles.slice(0, limit);
  if (shown.length === 0) {
    return `${title}\n\nNo articles found.`;
  }

  const lines: string[] = [title, `${shown.length} article(s)`, ''];
  shown.forEach((a, idx) => {
    lines.push(`${idx + 1}. **${a.title}**`);
    lines.push(`   Source: ${a.sourceName} (${a.category})${a.pubDate ? ` | ${a.pubDate}` : ''}`);
    if (a.summary) {
      lines.push(`   ${truncateSummary(a.summary)}`);
    }
    lines.push(`   URL: ${a.link}`);
    if (idx < shown.length - 1) lines.push('');
  });

  return lines.join('\n');
}

export function registerNewsTools(server: McpServer): void {
  server.tool(
    'list_news_sources',
    'List supported Indonesian news outlets (CNBC Indonesia, Antara News, Tempo) and their available RSS categories (`general`, `business`, `tech`). Use this to discover valid `source` and `category` values; call `get_latest_news` or `search_news` directly if you already know the filter.',
    {},
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    async () =>
      withErrorHandling(async () => {
        const lines = ['Indonesian News Sources', ''];
        for (const f of NEWS_FEEDS) {
          lines.push(`- **${f.sourceName}** (\`${f.source}\`) — category: \`${f.category}\``);
        }
        return textResult(lines.join('\n'));
      }),
  );

  server.tool(
    'get_latest_news',
    'Get a deduplicated digest of the latest Indonesian news headlines from CNBC Indonesia, Antara News, and Tempo, sorted newest-first. Returns article title, outlet, category, publication date, short summary, and URL. Use this for general news browsing; use `search_news` to find articles on a specific topic or entity.',
    {
      source: z
        .enum(['cnbc', 'antara', 'tempo'])
        .optional()
        .describe(
          'Optional outlet filter: "cnbc" (CNBC Indonesia), "antara" (Antara News), or "tempo" (Tempo). Omit to combine all three.',
        ),
      category: z
        .enum(['general', 'business', 'tech'])
        .optional()
        .describe(
          'Optional category filter: "general", "business", or "tech". Omit to combine all categories.',
        ),
      limit: z
        .number()
        .int()
        .min(1)
        .max(30)
        .default(15)
        .describe('Maximum number of articles to return, 1–30 (default: 15).'),
    },
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async ({ source, category, limit }) =>
      withErrorHandling(async () => {
        const articles = await fetchCombinedArticles(source, category);
        const scope = [source ?? 'all sources', category ?? 'all categories'].join(' / ');
        return textResult(
          formatNewsDigest(`Indonesian News Digest (${scope})`, articles, limit ?? 15),
        );
      }),
  );

  server.tool(
    'search_news',
    'Search recent Indonesian news RSS headlines and summaries across CNBC Indonesia, Antara News, and Tempo by case-insensitive keyword. Returns matching article titles, outlet, publication date, summary, and URL (recent feed window only, not a full historical archive). Use `get_latest_news` instead when browsing without a keyword.',
    {
      query: z
        .string()
        .min(1)
        .describe(
          'Case-insensitive keyword or phrase to match in article titles and summaries (e.g. "BI-Rate", "rupiah", "IHSG", "Whoosh").',
        ),
      source: z
        .enum(['cnbc', 'antara', 'tempo'])
        .optional()
        .describe(
          'Optional outlet filter: "cnbc", "antara", or "tempo". Omit to search all three.',
        ),
      category: z
        .enum(['general', 'business', 'tech'])
        .optional()
        .describe(
          'Optional category filter: "general", "business", or "tech". Omit to search all categories.',
        ),
      limit: z
        .number()
        .int()
        .min(1)
        .max(30)
        .default(15)
        .describe('Maximum number of matching articles to return, 1–30 (default: 15).'),
    },
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async ({ query, source, category, limit }) =>
      withErrorHandling(async () => {
        const articles = await fetchCombinedArticles(source, category);
        const matches = filterArticlesByKeyword(articles, query);
        return textResult(
          formatNewsDigest(`Indonesian News Search for "${query}"`, matches, limit ?? 15),
        );
      }),
  );
}
