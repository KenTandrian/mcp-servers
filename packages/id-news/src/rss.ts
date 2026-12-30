import { DEFAULT_USER_AGENT, fetchWithRetry, parseXml, TtlCache } from '@kentandrian/mcp-core';
import type { FeedDefinition, NewsCategory, NewsSource } from './feeds.js';

export const newsCache = new TtlCache(5 * 60 * 1000, 64);

export interface NewsArticle {
  title: string;
  link: string;
  pubDate: string;
  timestamp: number;
  summary: string;
  source: NewsSource;
  sourceName: string;
  category: NewsCategory;
}

interface RawRssItem {
  title?: string;
  link?: string;
  pubDate?: string;
  description?: string;
}

interface RssDoc {
  rss?: {
    channel?: {
      item?: RawRssItem[];
    };
  };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&apos;', "'")
    .replaceAll('&nbsp;', ' ');
}

function cleanHtmlText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const withoutTags = raw.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(withoutTags)
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}

/**
 * Parse an RSS 2.0 XML string into normalized `NewsArticle` records.
 */
export function parseRssItems(xml: string, feed: FeedDefinition): NewsArticle[] {
  const doc = parseXml<RssDoc>(xml, { arrayTags: ['item'] });
  const rawItems = doc.rss?.channel?.item ?? [];
  const items: NewsArticle[] = [];

  for (const raw of rawItems) {
    const title = cleanHtmlText(raw.title);
    const link = cleanHtmlText(raw.link);
    if (!title || !link) continue;

    const pubDate = cleanHtmlText(raw.pubDate);
    const parsedTime = pubDate ? Date.parse(pubDate) : Number.NaN;
    const summary = cleanHtmlText(raw.description);

    items.push({
      title,
      link,
      pubDate,
      timestamp: Number.isFinite(parsedTime) ? parsedTime : 0,
      summary,
      source: feed.source,
      sourceName: feed.sourceName,
      category: feed.category,
    });
  }

  return items;
}

/**
 * Fetch and parse an RSS feed with TTL caching and retry handling.
 */
export async function fetchFeed(feed: FeedDefinition): Promise<NewsArticle[]> {
  return newsCache.getOrSet(newsCache.key('feed', feed.source, feed.category), async () => {
    const res = await fetchWithRetry(
      feed.url,
      {
        method: 'GET',
        headers: {
          'User-Agent': DEFAULT_USER_AGENT,
          Accept: 'application/rss+xml, application/xml, text/xml',
        },
      },
      { label: `${feed.sourceName} (${feed.category})` },
    );
    const xml = await res.text();
    return parseRssItems(xml, feed);
  });
}
