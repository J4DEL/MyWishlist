import { DEFAULT_LAYOUT } from '../shared/config.js';
import { html, icon } from './ui.js';

export function Navigation(site) {
  return `<nav class="site-nav" aria-label="Site"><div class="nav-inner">
    <a class="wordmark" href="/">${html(site.logo_text)}</a>
    <div class="nav-end"><span class="connection" data-connection data-state="connecting"><i></i><span>Connecting</span></span>
      <a class="settings-link" href="/admin" aria-label="Owner settings" title="Owner settings">${icon('settings')}</a></div>
  </div></nav>`;
}

export function Header(site) {
  return `<header class="hero">
    <div class="hero-copy">
      <p class="theme-marker"><span>//</span> ${html(site.theme_name)}</p>
      <h1>${html(site.title)}</h1>
      ${site.subtitle ? `<p class="subtitle">${html(site.subtitle)}</p>` : ''}
    </div><div class="hero-geometry" aria-hidden="true"><div></div><div></div><div></div><div></div><span></span></div>
  </header>`;
}

export function PersonalMessage(site) {
  return site.personal_message ? `<aside class="personal-message" aria-label="Personal message">
    <span class="message-symbol" aria-hidden="true">✳</span><p>${html(site.personal_message)}</p></aside>` : '';
}

export function Footer(site, updatedAt) {
  let displayedDate = '';
  if (updatedAt) {
    displayedDate = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeZone: 'America/Edmonton' }).format(new Date(updatedAt));
  }
  return `<footer class="site-footer">${html(site.footer_text).split('\n').map((line) => `<span>${line}</span>`).join('')}
    ${displayedDate ? `<time datetime="${html(updatedAt)}">Updated ${html(displayedDate)}</time>` : ''}</footer>`;
}

export function applyLayout(root, configuration) {
  const width = Number(configuration?.content_width);
  root.style.setProperty('--content-width', `${width >= 600 && width <= 1300 ? width : DEFAULT_LAYOUT.content_width}px`);
}
