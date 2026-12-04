import { DEFAULT_SITE, DEFAULT_THEME } from '../shared/config.js';
import { bindStillFrames, DecorationLayer } from './decorations.js';
import { applyLayout, Footer, Header, Navigation, PersonalMessage } from './layout.js';
import { ThemeProvider } from './theme.js';
import { announce, api, bindImageFallback, html } from './ui.js';
import { CategoryFilter, matchingItems, PriceFilter, SortControl, WishlistList } from './wishlist.js';

const root = document.querySelector('#app');
if (location.pathname.startsWith('/admin')) {
  import('./admin.js').then(({ AdminDashboard }) => AdminDashboard(root)).catch(() => {
    root.innerHTML = '<main id="main" class="standalone"><h1>Dashboard unavailable</h1><a href="/admin">Try again</a></main>';
  });
} else {
  publicWishlist();
}

function publicWishlist() {
  const defaults = { category: '', price: 'all', min: '', max: '', sort: 'most' };
  const filters = { ...defaults };
  const empty = { items: [], categories: [], decorations: [], appearance: { site: DEFAULT_SITE, theme: DEFAULT_THEME } };
  let data = empty;
  let loaded = false;
  let fetching = false;
  let connection = 'connecting';
  let refreshTimer;
  let failures = 0;
  const mobile = matchMedia('(max-width: 650px)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  root.innerHTML = `<div class="site-shell"><div class="site-background"></div>
    <div id="navigation"></div><main class="site-content" id="main">
    <div class="decoration-stage" data-decoration-row="top" aria-hidden="true"></div><div id="site-header"></div>
    <div class="decoration-stage" data-decoration-row="middle" aria-hidden="true"></div>
    <section class="catalog" aria-label="Wishlist items">
      <div id="categories"></div>
      <div class="catalog-toolbar"><div class="catalog-count"><span>INDEX</span><span class="count-slash">/</span><output id="count">—</output></div>
        <div class="toolbar-controls">${SortControl(filters.sort)}${PriceFilter(filters)}</div></div>
      <div id="custom-price" class="custom-price" hidden>
        <label>Min price <input type="number" placeholder="0" min="0" step="0.01" inputmode="decimal" id="min-price"></label>
        <label>Max price <input type="number" placeholder="Any" min="0" step="0.01" inputmode="decimal" id="max-price"></label>
      </div><p id="catalog-status" class="catalog-status" role="status" hidden></p>
      <div id="wishlist-list" class="wishlist-list"></div>
      <p id="wishlist-reassurance" class="wishlist-reassurance" hidden>Desire ratings are just my personal preferences.</p>
    </section><div class="decoration-stage" data-decoration-row="bottom" aria-hidden="true"></div><div id="site-footer"></div></main></div>`;
  const $ = (selector) => root.querySelector(selector);

  function updateConnection(state) {
    connection = state;
    const indicator = $('[data-connection]');
    if (!indicator) return;
    indicator.dataset.state = state;
    indicator.lastElementChild.textContent = { live: 'Live', connecting: 'Connecting', offline: 'Offline' }[state];
  }

  function renderCategories() {
    const previous = $('#categories nav');
    const current = document.activeElement?.dataset.category;
    const scroll = previous?.scrollLeft ?? 0;
    $('#categories').innerHTML = CategoryFilter(data.categories, filters.category);
    $('#categories nav').scrollLeft = scroll;
    if (current !== undefined) {
      [...$('#categories nav').children].find((button) => button.dataset.category === current)?.focus({ preventScroll: true });
    }
  }

  function renderItems() {
    const list = $('#wishlist-list');
    const items = matchingItems(data.items, filters);
    const categories = new Map(data.categories.map((entry) => [entry.id, entry.name]));
    $('#count').textContent = loaded ? String(items.length).padStart(3, '0') : '—';
    const invalidRange = filters.price === 'custom' && filters.min !== '' && filters.max !== '' && Number(filters.min) > Number(filters.max);
    const minimum = $('#min-price');
    const maximum = $('#max-price');
    const invalidNumeric = filters.price === 'custom' && (!minimum.validity.valid || !maximum.validity.valid);
    const warning = invalidRange ? 'The maximum price must be at least the minimum.' : invalidNumeric ? 'Enter valid prices of zero or more.' : '';
    const status = $('#catalog-status');
    status.hidden = !warning;
    status.textContent = warning;
    list.innerHTML = !loaded && connection === 'offline'
      ? '<div class="empty-state"><h3>Wishlist unavailable</h3><p>Check your connection and try again.</p><button class="button" data-retry>Retry</button></div>'
      : WishlistList(items.map((item) => ({ item, category: categories.get(item.category_id) })), loaded, data.items.length);
    $('#wishlist-reassurance').hidden = !items.length;
    bindImageFallback(list);
  }

  function renderDecorations() {
    const decorations = DecorationLayer(data.decorations, { mobile: mobile.matches, reducedMotion: motion.matches });
    for (const [row, markup] of Object.entries(decorations)) {
      const stage = $(`[data-decoration-row="${row}"]`);
      stage.innerHTML = markup;
      bindStillFrames(stage);
    }
  }

  function render() {
    ThemeProvider(document.documentElement, data.appearance.theme);
    applyLayout(root, data.layout);
    document.title = `${data.appearance.site.title} · ${data.appearance.site.theme_name}`;
    $('#navigation').innerHTML = Navigation(data.appearance.site);
    $('#site-header').innerHTML = Header(data.appearance.site) + PersonalMessage(data.appearance.site);
    $('#site-footer').innerHTML = Footer(data.appearance.site, data.updated_at);
    renderDecorations();
    if (!data.categories.some((category) => category.id === filters.category)) filters.category = '';
    $('.price-control').title = data.items.some((item) => item.currency !== 'CAD')
      ? 'Prices use their listed currency. Filters compare listed amounts.'
      : '';
    renderCategories();
    renderItems();
    updateConnection(connection);
  }

  async function refresh() {
    clearTimeout(refreshTimer);
    if (fetching || document.hidden) return;
    if (!navigator.onLine) {
      updateConnection('offline');
      if (!loaded) renderItems();
      return;
    }
    fetching = true;
    try {
      const path = loaded ? `/api/wishlist?revision=${data.revision}` : '/api/wishlist';
      const fresh = await api(path, { signal: AbortSignal.timeout(12_000) });
      failures = 0;
      updateConnection(navigator.onLine ? 'live' : 'offline');
      if (fresh) {
        data = fresh;
        loaded = true;
        render();
      }
    } catch {
      failures = Math.min(failures + 1, 2);
      updateConnection('offline');
      if (!loaded) renderItems();
    } finally {
      fetching = false;
      if (!document.hidden && navigator.onLine) {
        refreshTimer = setTimeout(refresh, Math.min(60_000, 20_000 * 2 ** failures));
      }
    }
  }

  root.addEventListener('click', (event) => {
    const category = event.target.closest('[data-category]');
    if (category) {
      filters.category = category.dataset.category;
      renderCategories();
      renderItems();
      announce(`${Number($('#count').textContent)} matching items`);
    } else if (event.target.closest('[data-clear-filters]')) {
      Object.assign(filters, defaults);
      $('#sort-control').value = filters.sort;
      $('#price-control').value = filters.price;
      $('#custom-price').hidden = true;
      $('#min-price').value = '';
      $('#max-price').value = '';
      renderCategories();
      renderItems();
      $('[data-category=""]').focus();
    } else if (event.target.closest('[data-retry]')) {
      void refresh();
    }
  });
  root.addEventListener('change', (event) => {
    if (event.target.id === 'price-control') {
      filters.price = event.target.value;
      $('#custom-price').hidden = filters.price !== 'custom';
      renderItems();
    } else if (event.target.id === 'sort-control') {
      filters.sort = event.target.value;
      renderItems();
    }
  });
  root.addEventListener('input', (event) => {
    if (event.target.id === 'min-price' || event.target.id === 'max-price') {
      filters[event.target.id.split('-')[0]] = event.target.value;
      renderItems();
    }
  });
  render();
  mobile.addEventListener('change', renderDecorations);
  motion.addEventListener('change', renderDecorations);
  void refresh();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(refreshTimer);
    else void refresh();
  });
  window.addEventListener('online', () => void refresh());
  window.addEventListener('offline', () => {
    clearTimeout(refreshTimer);
    updateConnection('offline');
  });
}
