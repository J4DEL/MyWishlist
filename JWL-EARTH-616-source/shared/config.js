export const DEFAULT_SITE = Object.freeze({
  logo_text: '✳ / J.WL',
  theme_name: 'EARTH-616',
  title: 'THE WISHLIST.',
  subtitle: 'An evolving archive of my questionable spending desires.',
  personal_message: "Please don't ever feel obligated to get me anything!! I'd genuinely appreciate literally anything, and you don't even need to get me anything at all. I mostly made this website for fun and so you guys have something to reference in the future.",
  footer_text: 'EARTH-616 // BUILD 1.0\nEND OF TRANSMISSION.',
});

export const DEFAULT_THEME = Object.freeze({
  background: '#101014',
  card: '#1B1B21',
  accent: '#FF424C',
  text: '#F4F4F5',
  muted: '#9999A4',
  border: '#303038',
  inactive: '#393940',
  radius: 12,
  heading_font: 'system',
  body_font: 'system',
  mono_font: 'system',
  background_image: '',
  background_opacity: 0.2,
});

export const DEFAULT_LAYOUT = Object.freeze({ content_width: 960, card_layout: 'horizontal' });
export const DEFAULT_CATEGORIES = ['Tech', 'Clothing', 'Collectibles', 'Music', 'Experiences', 'Other'];
export const PRIORITIES = ['A little something', 'Would be cool', 'Would love', 'Really want', 'Currently obsessed'];
export const ANCHORS = Object.freeze({
  'top-left': 'Top left', 'top-right': 'Top right', 'bottom-left': 'Bottom left',
  'bottom-right': 'Bottom right', header: 'Header', footer: 'Footer', custom: 'Custom position',
});
export const FONT_OPTIONS = Object.freeze({
  system: 'System', geometric: 'Geometric', condensed: 'Condensed', serif: 'Serif',
  console: 'Console', courier: 'Courier',
});
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
export const MEDIA_PATH = /^\/media\/[a-f0-9-]{36}\.(png|jpg|gif|webp)$/;

export function safeUrl(value) {
  if (typeof value !== 'string' || !value || value.length > 2048) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function mediaUrl(value) {
  return MEDIA_PATH.test(value ?? '') ? value : safeUrl(value);
}
