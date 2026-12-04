import { mediaUrl } from '../shared/config.js';

export function html(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

const icons = {
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.54V21a2 2 0 0 1-4 0v-.08A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.63 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 0 1 0-4h.08A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.63a1.7 1.7 0 0 0 1-1.55V3a2 2 0 0 1 4 0v.08A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.52 1H21a2 2 0 0 1 0 4h-.08A1.7 1.7 0 0 0 19.4 15Z"/>',
  link: '<path d="M7 17 17 7M7 7h10v10"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="15" cy="8" r="1"/>',
  filter: '<path d="M4 7h16M7 12h10m-7 5h4"/><circle cx="8" cy="7" r="1.5"/><circle cx="15" cy="12" r="1.5"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  layers: '<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Zm-9 9 9 4.5 9-4.5m-18 4.5 9 4.5 9-4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
};

export function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${icons[name] ?? ''}</svg>`;
}

export function announce(message) {
  document.querySelector('#announcements').textContent = message;
}

export function status(root, message, kind = '') {
  const line = root.querySelector('[data-status]');
  if (!line) return;
  line.textContent = message;
  line.dataset.kind = kind;
}

export async function api(path, options = {}) {
  const headers = { ...options.headers };
  let body = options.body;
  if (body && !(body instanceof File)) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await fetch(path, { ...options, credentials: 'same-origin', headers, body });
  if (response.status === 204) return null;
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error ?? 'The server is temporarily unavailable.'), { status: response.status });
  return result;
}

export function bindImageFallback(root) {
  for (const image of root.querySelectorAll('img[data-fallback]')) {
    const showPlaceholder = () => {
      image.hidden = true;
      image.previousElementSibling.hidden = false;
    };
    image.addEventListener('error', showPlaceholder, { once: true });
    if (image.complete && !image.naturalWidth) showPlaceholder();
  }
}

export function thumbnail(url, className = '') {
  const source = mediaUrl(url);
  return `<span class="thumb ${className}"><span class="thumb-placeholder" ${source ? 'hidden' : ''}>${icon('image')}</span>
    ${source ? `<img data-fallback src="${html(source)}" alt="" loading="lazy" decoding="async">` : ''}</span>`;
}

export function options(list, selected) {
  return list.map(([value, label]) => `<option value="${html(value)}" ${String(selected) === String(value) ? 'selected' : ''}>${html(label)}</option>`).join('');
}

export async function withForm(form, operation) {
  if (form.dataset.busy) return;
  form.dataset.busy = 'true';
  const buttons = [...form.querySelectorAll('button:not([disabled])')];
  buttons.forEach((button) => { button.disabled = true; });
  try {
    await operation();
  } catch (failure) {
    status(form, failure.message, 'error');
  } finally {
    delete form.dataset.busy;
    buttons.forEach((button) => { button.disabled = false; });
  }
}
