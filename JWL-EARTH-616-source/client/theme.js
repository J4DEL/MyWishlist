import { DEFAULT_THEME, mediaUrl } from '../shared/config.js';

const fonts = {
  system: '',
  geometric: 'Avenir Next, Century Gothic, system-ui, sans-serif',
  condensed: 'Impact, Haettenschweiler, Arial Narrow, sans-serif',
  serif: 'Georgia, Cambria, serif',
  console: 'Consolas, Monaco, monospace',
  courier: 'Courier New, monospace',
};
const fallback = {
  heading: '"Arial Black", "Segoe UI", system-ui, sans-serif',
  body: '"Segoe UI", system-ui, sans-serif',
  mono: '"Cascadia Mono", Consolas, monospace',
};

export function ThemeProvider(target, configuration) {
  const theme = { ...DEFAULT_THEME, ...configuration };
  for (const name of ['background', 'card', 'accent', 'text', 'muted', 'border', 'inactive']) {
    const color = /^#[0-9a-f]{6}$/i.test(theme[name]) ? theme[name] : DEFAULT_THEME[name];
    target.style.setProperty(`--${name}`, color);
  }
  for (const name of ['heading', 'body', 'mono']) {
    target.style.setProperty(`--font-${name}`, fonts[theme[`${name}_font`]] || fallback[name]);
  }
  target.style.setProperty('--radius', `${Number(theme.radius)}px`);
  target.style.setProperty('--image-opacity', String(theme.background_opacity));
  const source = mediaUrl(theme.background_image);
  target.style.setProperty('--background-image', source ? `url("${source.replaceAll('"', '%22')}")` : 'none');
}
