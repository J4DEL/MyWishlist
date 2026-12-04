import { ANCHORS, DEFAULT_SITE, DEFAULT_THEME, FONT_OPTIONS, IMAGE_TYPES, MEDIA_PATH, mediaUrl, safeUrl } from '../shared/config.js';
import { error } from './http.js';

export function text(value, label, limit, required = false) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (clean.length > limit || (required && !clean) || /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(clean)) {
    error(400, `${label} ${required ? 'must contain 1 to' : 'can contain up to'} ${limit} characters.`);
  }
  return clean;
}

function number(value, label, min, max, integer = false) {
  if (value === '' || value === null || typeof value === 'boolean' || !Number.isFinite(Number(value))) {
    error(400, `${label} is required.`);
  }
  const result = Number(value);
  if (result < min || result > max || (integer && !Number.isInteger(result))) {
    error(400, `${label} must be between ${min} and ${max}.`);
  }
  return result;
}

function image(value) {
  const normalized = mediaUrl(value);
  if (value && !normalized) error(400, 'Use a valid HTTP or HTTPS image link.');
  return normalized;
}

export function item(input) {
  const productUrl = safeUrl(typeof input.product_url === 'string' ? input.product_url.trim() : '');
  if (!productUrl) error(400, 'Use a valid HTTP or HTTPS product link.');
  const currency = text(input.currency || 'CAD', 'Currency', 3, true).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) error(400, 'Use a three-letter currency code such as CAD.');
  const price = input.price === '' || input.price == null ? null : number(input.price, 'Price', 0, 10_000_000);
  return [
    text(input.name, 'Product name', 140, true), productUrl, image(input.image_url) || null,
    price === null ? null : Math.round(price * 100), currency, input.category_id || null,
    number(input.priority, 'Desire ranking', 1, 5, true), text(input.notes, 'Notes', 1600),
  ];
}

export function originalPrice(value) {
  return value === '' || value == null ? null : Math.round(number(value, 'Original price', 0, 10_000_000) * 100);
}

export function category(input) {
  return [text(input.name, 'Category name', 35, true), number(input.display_order, 'Order', 0, 999, true)];
}

export function appearance(input) {
  const site = {};
  for (const key of Object.keys(DEFAULT_SITE)) {
    const limit = { logo_text: 25, theme_name: 40, title: 75, subtitle: 200, personal_message: 2200, footer_text: 200 }[key];
    site[key] = text(input.site?.[key], key.replaceAll('_', ' '), limit, ['title', 'logo_text', 'theme_name'].includes(key));
  }
  const theme = { ...DEFAULT_THEME };
  for (const key of ['background', 'card', 'accent', 'text', 'muted', 'border', 'inactive']) {
    const color = input.theme?.[key];
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) error(400, 'Choose valid theme colours.');
    theme[key] = color;
  }
  for (const key of ['heading_font', 'body_font', 'mono_font']) {
    const font = input.theme?.[key];
    if (!Object.hasOwn(FONT_OPTIONS, font)) error(400, 'Choose a font from the menu.');
    theme[key] = font;
  }
  theme.radius = number(input.theme?.radius, 'Border radius', 0, 32, true);
  theme.background_image = image(input.theme?.background_image);
  theme.background_opacity = number(input.theme?.background_opacity, 'Background opacity', 0, 1);
  return { site, theme };
}

export function decoration(input) {
  if (!MEDIA_PATH.test(input.asset_url ?? '') || !IMAGE_TYPES.includes(input.asset_type)) error(400, 'Upload a valid decoration image.');
  if (!Object.hasOwn(ANCHORS, input.anchor)) error(400, 'Choose a valid position.');
  return [
    input.asset_url, input.asset_type, text(input.name, 'Decoration name', 70, true), input.anchor,
    number(input.x, 'Horizontal position', 0, 100), number(input.y, 'Vertical position', 0, 100),
    number(input.size, 'Size', 24, 260, true), number(input.opacity, 'Opacity', 0, 1),
    Number(input.visible === true || input.visible === 1), Number(input.mobile_visible === true || input.mobile_visible === 1),
    number(input.display_order, 'Order', 0, 999, true),
  ];
}
