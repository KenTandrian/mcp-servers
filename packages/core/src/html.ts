import { type HTMLElement, parse } from 'node-html-parser';

export type HtmlElement = HTMLElement;

/**
 * Parse an HTML document or fragment into a queryable DOM tree (`node-html-parser`).
 */
export function parseHtml(html: string): HtmlElement {
  return parse(html);
}

/**
 * Strip HTML tags, decode HTML5 entities, and collapse whitespace into clean plain text.
 */
export function htmlToText(html: string): string {
  if (!html) return '';
  return parse(html)
    .structuredText.replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}
