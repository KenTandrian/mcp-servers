import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { htmlToText, parseHtml } from '../src/html.ts';

describe('html helpers', () => {
  it('parses HTML and supports CSS selectors and attributes', () => {
    const root = parseHtml(
      '<div class="card"><a href="/promo/1">Diskon &amp; Cashback</a></div><script id="__NEXT_DATA__">{"ok":true}</script>',
    );
    const link = root.querySelector('.card a');
    assert.equal(link?.getAttribute('href'), '/promo/1');
    assert.equal(link?.textContent.trim(), 'Diskon & Cashback');
    assert.equal(root.querySelector('script#__NEXT_DATA__')?.textContent, '{"ok":true}');
  });

  it('strips tags, decodes HTML5 entities, and collapses whitespace cleanly', () => {
    assert.equal(
      htmlToText('<p>Bank&nbsp;Indonesia &mdash; <b>BI-Rate</b> &amp; Rupiah&#39;s trend.</p>'),
      "Bank Indonesia — BI-Rate & Rupiah's trend.",
    );
    assert.equal(htmlToText('<p>Line 1</p><p>Line 2</p>'), 'Line 1 Line 2');
    assert.equal(htmlToText(''), '');
  });
});
