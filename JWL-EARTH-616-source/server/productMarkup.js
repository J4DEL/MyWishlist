const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', copy: '©', reg: '®', trade: '™' };
const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const openTag = /<!--|<(\/?)([a-z][a-z\d:-]*)\b/gi;
const featuredTag = /<!--|<(\/?)(meta|link|script|style|title|textarea|template|form)\b/gi;
const MAX_JSON_BLOCK = 192 * 1024;

export function decodeMarkup(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, key) => {
    if (key[0] !== '#') return Object.hasOwn(entities, key) ? entities[key] : entity;
    const code = key[1]?.toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : entity;
  });
}

function readTagEnd(markup, start) {
  let quote = '';
  for (let position = start; position < Math.min(markup.length, start + 4096); position++) {
    const char = markup[position];
    if (quote) {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '>') return position;
    else if (char === '<') return -1;
  }
  return -1;
}

function attributes(input) {
  const result = Object.create(null);
  for (const [, key, double, single, bare] of input.matchAll(/([^\s=/<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)) {
    const name = key.toLowerCase();
    if (!(name in result)) result[name] = double ?? single ?? bare ?? '';
  }
  return result;
}

function skipRaw(markup, lower, name, start) {
  const closing = lower.indexOf('</' + name, start);
  return closing === -1 ? markup.length : (lower.indexOf('>', closing) + 1 || markup.length);
}

function addRecord(target, object) {
  if (Array.isArray(object)) target.push(...object.slice(0, 32));
  else if (object && typeof object === 'object') target.push(object);
}

export function scanMarkup(markup) {
  const lower = markup.toLowerCase();
  const found = { meta: Object.create(null), canonical: '', jsonLd: [], embedded: [], title: '', currency: '',
    microdata: [], malformed: false, challenge: false };
  featuredTag.lastIndex = 0;
  for (let match; (match = featuredTag.exec(markup)); ) {
    if (match[0] === '<!--') {
      const end = lower.indexOf('-->', featuredTag.lastIndex);
      featuredTag.lastIndex = end < 0 ? markup.length : end + 3;
      continue;
    }
    if (match[1]) continue;
    const name = match[2].toLowerCase();
    const tagEnd = readTagEnd(markup, featuredTag.lastIndex);
    if (tagEnd < 0) continue;
    const attrs = attributes(markup.slice(featuredTag.lastIndex, tagEnd));
    featuredTag.lastIndex = tagEnd + 1;
    if (name === 'meta') {
      const key = (attrs.property || attrs.name || '').toLowerCase();
      if (/^(?:og:|product:|twitter:)/.test(key) && attrs.content && !(key in found.meta)) {
        found.meta[key] = decodeMarkup(attrs.content);
      }
    } else if (name === 'link') {
      if (attrs.rel?.toLowerCase() === 'canonical' && attrs.href) found.canonical ||= decodeMarkup(attrs.href);
    } else if (name === 'form') {
      if (/^(?:challenge-form|captcha-form)$/i.test(attrs.id ?? '')) found.challenge = true;
    } else {
      const start = tagEnd + 1;
      const end = lower.indexOf('</' + name, start);
      featuredTag.lastIndex = skipRaw(markup, lower, name, start);
      if (end < 0) continue;
      if (name === 'title') found.title ||= decodeMarkup(markup.slice(start, Math.min(end, start + 300))).trim();
      if (name !== 'script') continue;
      const type = attrs.type?.split(';', 1)[0].trim().toLowerCase();
      const structured = type === 'application/ld+json';
      const embedded = type === 'application/json' && /^(?:__NEXT_DATA__|(?:productjson|product-json)(?:[-_].*)?)$/i.test(attrs.id ?? '');
      if ((structured || embedded) && end - start <= MAX_JSON_BLOCK && found.jsonLd.length + found.embedded.length < 48) {
        try {
          const data = JSON.parse(markup.slice(start, end));
          addRecord(structured ? found.jsonLd : found.embedded, data);
        } catch {
          found.malformed = true;
        }
      } else if (structured || embedded) {
        found.malformed = true;
      } else if (!found.currency && end - start <= 16_384) {
        const storefront = markup.slice(start, end).match(/\bShopify\.currency\s*=\s*\{\s*["']active["']\s*:\s*["']([A-Z]{3})["']/);
        if (storefront) found.currency = storefront[1];
      }
    }
  }
  if (lower.includes('itemprop') && /\bitemtype\s*=\s*["']?https?:\/\/schema\.org\/product\b/i.test(markup)) {
    found.microdata = scanMicrodata(markup, lower);
  }
  return found;
}

function scanMicrodata(markup, lower) {
  const records = [];
  const stack = [];
  openTag.lastIndex = 0;
  for (let match; (match = openTag.exec(markup)) && records.length < 24; ) {
    if (match[0] === '<!--') {
      const end = lower.indexOf('-->', openTag.lastIndex);
      openTag.lastIndex = end < 0 ? markup.length : end + 3;
      continue;
    }
    const tag = match[2].toLowerCase();
    const end = readTagEnd(markup, openTag.lastIndex);
    if (end < 0) continue;
    const raw = markup.slice(openTag.lastIndex, end);
    openTag.lastIndex = end + 1;
    if (match[1]) {
      const index = stack.findLastIndex((entry) => entry.tag === tag);
      if (index >= 0) stack.length = index;
      continue;
    }
    if (['script', 'style', 'textarea', 'template'].includes(tag)) {
      openTag.lastIndex = skipRaw(markup, lower, tag, end + 1);
      continue;
    }
    const parent = stack.at(-1);
    let item = parent?.item;
    if (/\b(?:itemprop|itemscope)\b/i.test(raw)) {
      const attrs = attributes(raw);
      const property = attrs.itemprop?.split(/\s+/)[0];
      if ('itemscope' in attrs) {
        const type = attrs.itemtype?.match(/https?:\/\/schema\.org\/(Product|Offer|UnitPriceSpecification|PriceSpecification)\b/i)?.[1];
        if (type?.toLowerCase() === 'product') {
          item = { '@type': 'Product' };
          records.push(item);
        } else if (item && type && (property === 'offers' || property === 'priceSpecification')) {
          const child = { '@type': type };
          (item[property] ??= []).push(child);
          item = child;
        } else item = null;
      } else if (item && /^(name|image|url|sku|color|size|price|priceCurrency|availability|priceType)$/.test(property ?? '')) {
        const next = markup.indexOf('<', end + 1);
        const rawValue = attrs.content ?? attrs.href ?? attrs.src ?? attrs.value ??
          (next > end && next - end <= 300 ? markup.slice(end + 1, next) : '');
        if (rawValue && !(property in item)) item[property] = decodeMarkup(rawValue).trim();
      }
    }
    if (!voidTags.has(tag) && stack.length < 128) stack.push({ tag, item });
  }
  return records;
}
