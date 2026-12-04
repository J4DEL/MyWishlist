import { DEFAULT_SITE, DEFAULT_THEME } from '../shared/config.js';
import { DecorationLayer } from './decorations.js';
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
  let furtherRefresh = false;
  let connection = 'connecting';
  let streamActive = false;
  let streamRevision = Infinity;
  let lastSse = 0;

  root.innerHTML = `<div class="site-shell"><div class="site-background"></div><div id="decor-layer"></div>
    <div id="navigation"></div><main class="site-content" id="main"><div id="site-header"></div>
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
    </section><div id="site-footer"></div></main></div>`;
  const $ = (selector) => root.querySelector(selector);

  function updateConnection(state) {
    connection = state;
    const indicator = $('[data-connection]');
    if (!indicator) return;
    indicator.dataset.state = state;
    indicator.lastElementChild.textContent = { live: 'Live', refreshing: 'Syncing', connecting: 'Connecting', offline: 'Offline' }[state];
  }

  function updateSyncStatus() {
    const synchronized = loaded && streamActive && data.revision >= streamRevision;
    updateConnection(!navigator.onLine ? 'offline' : synchronized ? 'live' : loaded ? 'refreshing' : 'connecting');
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

  function render() {
    ThemeProvider(document.documentElement, data.appearance.theme);
    applyLayout(root, data.layout);
    document.title = `${data.appearance.site.title} · ${data.appearance.site.theme_name}`;
    const decorations = DecorationLayer(data.decorations);
    $('#navigation').innerHTML = Navigation(data.appearance.site);
    $('#site-header').innerHTML = Header(data.appearance.site) + decorations.header + PersonalMessage(data.appearance.site);
    $('#decor-layer').innerHTML = decorations.desktop;
    $('#site-footer').innerHTML = decorations.footer + Footer(data.appearance.site, data.updated_at);
    if (!data.categories.some((category) => category.id === filters.category)) filters.category = '';
    $('.price-control').title = data.items.some((item) => item.currency !== 'CAD')
      ? 'Prices use their listed currency. Filters compare listed amounts.'
      : '';
    renderCategories();
    renderItems();
    updateConnection(connection);
  }

  async function refresh() {
    if (fetching) { furtherRefresh = true; return; }
    fetching = true;
    try {
      const fresh = await api('/api/wishlist', { signal: AbortSignal.timeout(12_000) });
      const change = !loaded || data.revision !== fresh.revision;
      data = fresh;
      loaded = true;
      updateSyncStatus();
      if (change) render();
    } catch {
      updateConnection('offline');
      if (!loaded) renderItems();
    } finally {
      fetching = false;
      if (furtherRefresh) { furtherRefresh = false; void refresh(); }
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
  void refresh();
  const live = new EventSource('/api/events');
  function onSignal() {
    lastSse = Date.now();
    streamActive = true;
    updateSyncStatus();
    if (!loaded || data.revision < streamRevision) void refresh();
  }
  live.addEventListener('heartbeat', onSignal);
  live.addEventListener('revision', (event) => {
    streamRevision = Number(event.data);
    onSignal();
  });
  live.onerror = () => {
    streamActive = false;
    if (navigator.onLine) { updateConnection('refreshing'); void refresh(); }
    else updateConnection('offline');
  };
  setInterval(() => {
    if (Date.now() - lastSse > 15_000) {
      streamActive = false;
      if (document.visibilityState === 'visible') void refresh();
    }
  }, 7_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
  window.addEventListener('online', () => void refresh());
  window.addEventListener('offline', () => {
    streamActive = false;
    updateConnection('offline');
  });
}
