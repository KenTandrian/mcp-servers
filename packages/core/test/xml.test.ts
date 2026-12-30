import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isValidXml, parseXml } from '../src/xml.js';

describe('xml helpers', () => {
  it('validates well-formed XML and rejects HTML WAF pages', () => {
    assert.equal(isValidXml('<DataSet><Table><id>1</id></Table></DataSet>'), true);
    assert.equal(
      isValidXml(
        '<html><head><title>Request Rejected</title></head><body>Rejected<br>ID: 123</body></html>',
      ),
      false,
    );
    assert.equal(isValidXml('   '), false);
  });

  it('parses XML with CDATA, entities, and arrayTags normalization', () => {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
      <rss><channel><item>
        <title><![CDATA[Rupiah &amp; Gold <Update>]]></title>
        <codeNum>0123</codeNum>
      </item></channel></rss>`;

    const doc = parseXml<{
      rss: { channel: { item: Array<{ title: string; codeNum: string }> } };
    }>(xml, { arrayTags: ['item'], validate: true });

    assert.equal(doc.rss.channel.item.length, 1);
    assert.equal(doc.rss.channel.item[0]?.title, 'Rupiah &amp; Gold <Update>');
    assert.equal(doc.rss.channel.item[0]?.codeNum, '0123');
  });

  it('throws when validate: true is given invalid XML', () => {
    assert.throws(
      () => parseXml('<html><body><br>Blocked</body></html>', { validate: true }),
      /Invalid XML document/,
    );
  });
});
