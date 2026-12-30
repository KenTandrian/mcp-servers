import { XMLParser, XMLValidator } from 'fast-xml-parser';

export interface ParseXmlOptions {
  /** Tag names that should always be normalized to arrays even when only one occurs. */
  arrayTags?: string[];
  /** Reject malformed XML (such as HTML WAF challenge pages) before parsing. Default: false. */
  validate?: boolean;
}

/**
 * Returns true if the input is well-formed XML according to fast-xml-parser's strict validator.
 */
export function isValidXml(xml: string): boolean {
  return xml.trim().length > 0 && XMLValidator.validate(xml) === true;
}

/**
 * Parse an XML document into a plain JS object with safe defaults
 * (string tag values, CDATA & XML entity decoding, trimmed text).
 */
export function parseXml<T = Record<string, unknown>>(
  xml: string,
  options: ParseXmlOptions = {},
): T {
  if (options.validate && !isValidXml(xml)) {
    throw new Error('Invalid XML document');
  }

  const arrayTagSet = options.arrayTags ? new Set(options.arrayTags) : undefined;
  const parser = new XMLParser({
    ignoreAttributes: true,
    parseTagValue: false,
    trimValues: true,
    processEntities: true,
    ...(arrayTagSet ? { isArray: (tagName: string) => arrayTagSet.has(tagName) } : {}),
  });

  return parser.parse(xml) as T;
}
