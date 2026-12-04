import { ANCHORS, DEFAULT_SITE, DEFAULT_THEME, FONT_OPTIONS, IMAGE_TYPES, MAX_IMAGE_BYTES, PRIORITIES } from '../shared/config.js';
import { bindDrag, DragPreview, setDragImage } from './decorations.js';
import { Footer, Header, PersonalMessage } from './layout.js';
import { refreshPrices } from './price-refresh.js';
import { ThemeProvider } from './theme.js';
import { announce, api, bindImageFallback, html, icon, options, status, thumbnail, withForm } from './ui.js';
import { priceLabel, Rank } from './wishlist.js';

const sections = ['Wishlist', 'Appearance', 'Decorations', 'Settings'];
const acceptedImages = IMAGE_TYPES.join(',');
const blankItem = { name: '', product_url: '', price: '', currency: 'CAD', category_id: '', priority: 3, notes: '', image_url: '' };
const blankDecoration = { name: '', anchor: 'top-right', x: 100, y: 9, size: 96, opacity: 1, visible: true, mobile_visible: false, display_order: 0 };

function field(label, name, value, attributes = '') {
  return `<label class="field"><span>${label}</span><input name="${name}" value="${html(value)}" ${attributes}></label>`;
}

function selectField(label, name, selected, choices) {
  return `<label class="field"><span>${label}</span><span class="select-wrap">
    <select name="${name}">${options(choices, selected)}</select>${icon('chevron')}</span></label>`;
}

function area(label, name, value, limit) {
  return `<label class="field"><span>${label}</span><textarea name="${name}" rows="3" maxlength="${limit}">${html(value)}</textarea></label>`;
}

function fileField(label) {
  return `<label class="field"><span>${label}</span><input type="file" name="file" accept="${acceptedImages}"><small>PNG, JPEG, GIF or WebP up to 8 MB</small></label>`;
}

function notice() {
  return '<p class="form-status" data-status aria-live="polite"></p>';
}

function buttons(label, cancel = true) {
  return `<div class="form-actions"><button class="button primary" type="submit">${label}</button>
    ${cancel ? '<button class="button" type="button" data-close>Cancel</button>' : ''}</div>${notice()}`;
}

function checked(condition) {
  return condition ? 'checked' : '';
}

async function sendFile(file) {
  if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) throw new Error('Choose a PNG, JPEG, GIF or WebP image up to 8 MB.');
  return api('/api/admin/upload', { method: 'POST', body: file, headers: { 'content-type': file.type } });
}

function formRecord(form) {
  const values = Object.fromEntries(new FormData(form));
  delete values.file;
  return values;
}

export async function AdminDashboard(root) {
  document.title = 'Owner dashboard · J.WL';
  ThemeProvider(document.documentElement, DEFAULT_THEME);
  let data;
  let section = 'Wishlist';
  let search = '';
  let feedback = '';
  let activeTheme;
  let refreshingAll = false;

  const $ = (selector) => root.querySelector(selector);
  root.innerHTML = '<main class="standalone" id="main"><a class="wordmark" href="/">✳ / J.WL</a><p>Checking owner access…</p></main>';

  async function load() {
    try {
      const session = await api('/api/auth/session');
      if (session.authenticated) {
        data = await api('/api/admin/data');
        render();
      } else {
        renderLogin(session);
      }
    } catch (failure) {
      $('main').innerHTML = `<a class="wordmark" href="/">✳ / J.WL</a><h1>Dashboard unavailable</h1>
        <p>${html(failure.message)}</p><button class="button" data-try-login>Retry</button>`;
      $('[data-try-login]').onclick = load;
    }
  }

  function renderLogin({ setup, verifyOwner }) {
    const needsVerification = verifyOwner && !setup;
    const setupContent = setup === 'code'
      ? '<p class="muted">Use the one-time setup code and choose an email and password for the dashboard.</p>'
      : '<p class="muted">Choose a password for the dashboard. Use your verified owner email when signing in again.</p>';
    root.innerHTML = `<main id="main" class="standalone login-shell">
      <a class="wordmark" href="/">✳ / J.WL</a>
      ${needsVerification ? `<section class="studio-panel login-panel">
        <p class="theme-marker"><span>//</span> OWNER ACCESS</p>
        <h1>Set up owner access</h1>
        <p class="muted">Verify your site owner account to create a dashboard password.</p>
        <a class="button primary" href="/signin-with-chatgpt?return_to=%2Fadmin" target="_top">Verify with ChatGPT</a>
      </section>` : `<form class="studio-panel login-panel" id="login">
        <p class="theme-marker"><span>//</span> OWNER ACCESS</p>
        <h1>${setup ? 'Set up owner access' : 'Sign in'}</h1>
        ${setup ? setupContent : ''}
        ${setup === 'code' ? field('Setup code', 'code', '', 'type="password" required autocomplete="off"') : ''}
        ${setup !== 'verified' ? field('Email', 'email', '', 'type="email" required autocomplete="username" maxlength="254"') : ''}
        ${field('Password', 'password', '', `type="password" required maxlength="128" autocomplete="${setup ? 'new-password' : 'current-password'}" ${setup ? 'minlength="12"' : ''}`)}
        ${buttons(setup ? 'Create owner account' : 'Sign in', false)}
      </form>`}
      <a href="/" class="back-link">Back to the wishlist</a>
    </main>`;
    const form = $('#login');
    form?.addEventListener('submit', (event) => {
      event.preventDefault();
      void withForm(form, async () => {
        status(form, setup ? 'Creating owner account…' : 'Signing in…');
        await api('/api/auth/' + (setup ? 'setup' : 'login'), { method: 'POST', body: formRecord(form) });
        data = await api('/api/admin/data');
        render();
      });
    });
  }

  function render() {
    root.innerHTML = `<div class="admin-shell">
      <nav class="site-nav" aria-label="Site"><div class="nav-inner">
        <a class="wordmark" href="/">${html(data.appearance.site.logo_text)}</a>
        <div class="nav-end"><a class="back-link" href="/">View wishlist ${icon('link')}</a>
        <button class="button" data-logout>Sign out</button></div></div></nav>
      <main class="admin-main" id="main">
        <div class="admin-heading"><p class="theme-marker"><span>//</span> OWNER ACCESS</p><h1>Dashboard</h1></div>
        <nav class="admin-tabs" aria-label="Dashboard sections">${sections.map((tab) =>
          `<button type="button" data-section="${tab}" aria-current="${section === tab ? 'page' : 'false'}">${tab}</button>`).join('')}</nav>
        <p class="feedback" data-status aria-live="polite">${html(feedback)}</p>
        <section id="admin-section" aria-label="${section}"></section>
      </main><dialog id="editor" aria-labelledby="editor-title"></dialog></div>`;
    if (section === 'Wishlist') renderWishlist();
    if (section === 'Appearance') renderAppearance();
    if (section === 'Decorations') renderDecorations();
    if (section === 'Settings') renderSettings();
  }

  function renderWishlist() {
    const panel = $('#admin-section');
    panel.innerHTML = `<div class="section-heading"><div><h2>Wishlist</h2><p class="muted">Items appear on the public wishlist as soon as you save.</p></div>
      <div class="wishlist-actions">
        <button class="button" type="button" data-refresh-all ${refreshingAll || !data.items.some((item) => item.price_refresh_enabled) ? 'disabled' : ''}>Refresh all prices</button>
        <button class="button primary" data-edit-item>${icon('plus')} Add item</button>
      </div></div>
      <label class="field search-field"><span class="visually-hidden">Search items</span><input type="search" id="search-items" placeholder="Search items" value="${html(search)}"></label>
      <div class="manage-list" id="manage-items"></div>`;
    const showItems = () => {
      const query = search.trim().toLowerCase();
      const category = new Map(data.categories.map((entry) => [entry.id, entry.name]));
      const items = data.items.filter((item) => [item.name, item.notes, category.get(item.category_id)].some((value) => value?.toLowerCase().includes(query)));
      $('#manage-items').innerHTML = items.length ? items.map((item) => `<div class="manage-row">
        ${thumbnail(item.image_url)}<div class="manage-copy"><strong>${html(item.name)}</strong>
        <small>${html(category.get(item.category_id) ?? 'Uncategorized')} · ${html(priceLabel(item))}</small></div>
        ${Rank(item.priority)}<button class="button" data-edit-item="${html(item.id)}">Edit</button></div>`).join('')
        : `<div class="studio-panel muted">${query ? 'No matching items.' : 'Nothing on the list yet.'}</div>`;
      bindImageFallback($('#manage-items'));
    };
    $('#search-items').addEventListener('input', (event) => { search = event.target.value; showItems(); });
    showItems();
  }

  async function refreshAllPrices(button) {
    if (refreshingAll) return;
    refreshingAll = true;
    button.disabled = true;
    try {
      const { total, refreshed, unavailable, stop } = await refreshPrices(
        data.items,
        (id) => api('/api/admin/price-refresh/' + id, { method: 'POST' }),
        (current, count) => status(root, `Checking ${current} of ${count} prices…`),
      );
      await reload([`Prices refreshed ${refreshed} of ${total}.`,
        unavailable ? `${unavailable} unavailable.` : '', stop].filter(Boolean).join(' '));
    } finally {
      refreshingAll = false;
      const currentButton = $('[data-refresh-all]');
      if (currentButton) currentButton.disabled = !data.items.some((item) => item.price_refresh_enabled);
    }
  }

  function renderSettings() {
    $('#admin-section').innerHTML = `<div class="section-heading"><div><h2>Categories</h2>
      <p class="muted">Manage the tabs visitors see above the list.</p></div><button class="button primary" data-edit-category>${icon('plus')} Add category</button></div>
      <div class="manage-list">${data.categories.map((category) => `<div class="manage-row"><div class="manage-copy">
        <strong>${html(category.name)}</strong><small>Order ${Number(category.display_order)}</small></div>
        <button class="button" data-edit-category="${html(category.id)}">Edit</button></div>`).join('') || '<div class="studio-panel muted">No categories yet.</div>'}</div>
      <div class="studio-panel sharing-panel"><div><h2>Public link</h2><a href="/" class="back-link">${html(location.origin)}</a></div>
      <button class="button" data-copy-url>Copy link</button></div>`;
  }

  function renderDecorations() {
    $('#admin-section').innerHTML = `<div class="section-heading"><div><h2>Decorations</h2>
      <p class="muted">Upload an image or GIF and place it around the wishlist.</p></div>
      <button class="button primary" data-edit-decoration>${icon('plus')} Add decoration</button></div>
      <div class="manage-list">${data.decorations.map((item) => `<div class="manage-row">
        ${thumbnail(item.asset_url, 'decoration-thumbnail')}<div class="manage-copy"><strong>${html(item.name)}</strong>
        <small>${html(ANCHORS[item.anchor])} · ${item.visible ? (item.mobile_visible ? 'Desktop and mobile' : 'Desktop') : 'Hidden'}</small></div>
        <button class="button" data-edit-decoration="${html(item.id)}">Edit</button></div>`).join('') || '<div class="studio-panel muted">No decorations yet.</div>'}</div>`;
    bindImageFallback($('#admin-section'));
  }

  function openEditor(title, contents) {
    const dialog = $('#editor');
    if (dialog.open) dialog.close();
    dialog.innerHTML = `<div class="dialog-heading"><h2 id="editor-title">${html(title)}</h2>
      <button class="settings-link" type="button" aria-label="Close editor" data-close>${icon('close')}</button></div>${contents}`;
    dialog.showModal();
    return dialog;
  }

  async function reload(message) {
    try {
      data = await api('/api/admin/data');
      if ($('#editor').open) $('#editor').close();
      feedback = message;
      render();
      announce(message);
    } catch {
      const dialog = $('#editor');
      if (dialog.open) dialog.close();
      feedback = message + ' Reload the dashboard to see the latest data.';
      status(root, feedback);
      announce(feedback);
    }
  }

  function removeRecord(type, record, title) {
    const name = record.name;
    if (!window.confirm(type === 'categories'
      ? `Delete “${name}”? Its items will become uncategorized.`
      : `Delete “${name}”?`)) return;
    const form = $('#editor form');
    void withForm(form, async () => {
      status(form, 'Deleting…');
      await api(`/api/admin/${type}/${encodeURIComponent(record.id)}`, { method: 'DELETE' });
      await reload(`${title} deleted.`);
    });
  }

  function editItem(id) {
    const record = data.items.find((item) => item.id === id);
    const item = { ...(record ?? blankItem), price: record?.price == null ? '' : (record.price / 100).toFixed(2),
      original_price: record?.original_price == null ? '' : (record.original_price / 100).toFixed(2) };
    const categories = [['', 'Uncategorized'], ...data.categories.map((category) => [category.id, category.name])];
    const dialog = openEditor(record ? 'Edit item' : 'Add item', `<form class="editor-form">
      ${field('Product name', 'name', item.name, 'required maxlength="140"')}
      <div class="product-link-field">
        ${field('Product link', 'product_url', item.product_url, 'type="url" required maxlength="2048"')}
        <button class="button" type="button" data-autofill>Auto-fill</button>
      </div>
      <div class="form-grid triple">${field('Price', 'price', item.price, 'type="number" inputmode="decimal" min="0" max="10000000" step="0.01"')}
      ${field('Currency', 'currency', item.currency, 'required maxlength="3" pattern="[A-Za-z]{3}"')}${selectField('Category', 'category_id', item.category_id ?? '', categories)}</div>
      <div class="form-grid triple">
        ${field('Original price', 'original_price', item.original_price, 'type="number" inputmode="decimal" min="0" max="10000000" step="0.01" placeholder="Optional"')}
        ${field('Selected variant', 'variant', item.variant ?? '', 'maxlength="120" placeholder="Optional"')}
        ${field('Availability', 'availability', item.availability ?? '', 'maxlength="60" placeholder="Optional"')}
      </div>
      <div class="price-settings">
        <label class="manual-price"><input type="checkbox" name="manual_price" ${checked(item.price_refresh_enabled === 0)}> Keep manual price</label>
        ${record ? '<button class="button" type="button" data-refresh-price>Refresh price</button>' : ''}
        <small class="muted" data-price-checked></small>
      </div>
      <fieldset class="priority-field"><legend>Desire ranking</legend>
        <div class="priority-picker">${PRIORITIES.map((name, index) => `<label title="${html(name)}"><input type="radio" name="priority" value="${index + 1}" ${checked(item.priority === index + 1)}><span>${index + 1}</span></label>`).join('')}</div>
        <small data-priority-text>${html(PRIORITIES[item.priority - 1])}</small></fieldset>
      <div class="image-controls"><div data-image-preview>${thumbnail(item.image_url)}</div><div>
      ${fileField('Upload product image')}${field('Or use an image link', 'image_url', item.image_url, 'maxlength="2048" placeholder="https://"')}</div></div>
      ${area('Notes', 'notes', item.notes, 1600)}
      ${buttons(record ? 'Save changes' : 'Add item')}
      ${record ? '<button class="button danger" type="button" data-delete>Delete item</button>' : ''}</form>`);
    const form = dialog.querySelector('form');
    const file = form.elements.file;
    const preview = form.querySelector('[data-image-preview]');
    let temporary;
    let checkedAt = item.price_checked_at;
    const showCheckedAt = () => {
      const formatted = checkedAt ? new Date(checkedAt).toLocaleString() : 'Never';
      form.querySelector('[data-price-checked]').textContent = 'Last successful price check · ' + formatted;
    };
    showCheckedAt();
    const updatePreview = () => {
      if (temporary) URL.revokeObjectURL(temporary);
      temporary = file.files[0] ? URL.createObjectURL(file.files[0]) : '';
      preview.innerHTML = temporary ? `<span class="thumb"><img src="${html(temporary)}" alt="Product image preview"></span>` : thumbnail(form.elements.image_url.value);
      bindImageFallback(preview);
    };
    file.addEventListener('change', updatePreview);
    form.elements.image_url.addEventListener('input', updatePreview);
    form.elements.product_url.addEventListener('input', () => {
      checkedAt = form.elements.product_url.value.trim() === item.product_url &&
        form.elements.variant.value.trim() === (item.variant ?? '') ? item.price_checked_at : null;
      showCheckedAt();
    });
    form.elements.variant.addEventListener('input', () => {
      checkedAt = null;
      showCheckedAt();
    });
    form.querySelector('[data-autofill]').addEventListener('click', () => {
      const link = form.elements.product_url;
      if (!link.value.trim() || !link.reportValidity()) {
        status(form, 'Enter a valid product link.', 'error');
        return;
      }
      void withForm(form, async () => {
        const url = link.value.trim();
        status(form, 'Looking up product details.');
        const product = await api('/api/admin/product-lookup', { method: 'POST', body: { url } });
        if (url !== link.value.trim()) {
          status(form, 'The link changed. Use Auto-fill again for this link.');
          return;
        }
        for (const name of ['name', 'image_url', 'availability', 'variant']) {
          if (product[name] && (name !== 'image_url' || !file.files[0])) form.elements[name].value = product[name];
        }
        if (product.checked_at && !form.elements.manual_price.checked) {
          const changedCurrency = form.elements.currency.value.toUpperCase() !== product.currency;
          form.elements.price.value = (product.price / 100).toFixed(2);
          if (product.original_price != null) {
            form.elements.original_price.value = (product.original_price / 100).toFixed(2);
          } else if (changedCurrency) {
            form.elements.original_price.value = '';
          }
          form.elements.currency.value = product.currency;
          checkedAt = product.checked_at;
          showCheckedAt();
        }
        updatePreview();
        status(form, product.diagnostic?.message ?? 'Product details loaded. Review them before saving.');
      });
    });
    form.querySelector('[data-refresh-price]')?.addEventListener('click', () => {
      void withForm(form, async () => {
        if (form.elements.product_url.value.trim() !== item.product_url) throw new Error('Save the new product link before refreshing.');
        if (form.elements.manual_price.checked || item.price_refresh_enabled === 0) {
          throw new Error('To refresh this item, turn off Keep manual price and save.');
        }
        status(form, 'Checking the retailer price.');
        const updated = await api('/api/admin/price-refresh/' + record.id, { method: 'POST' });
        item.price_checked_at = checkedAt = updated.price_checked_at;
        if (form.elements.product_url.value.trim() === item.product_url) {
          form.elements.price.value = (updated.price / 100).toFixed(2);
          form.elements.currency.value = updated.currency;
          showCheckedAt();
        }
        Object.assign(record, updated);
        status(form, 'Price checked and saved.');
      });
    });
    dialog.addEventListener('close', () => { if (temporary) URL.revokeObjectURL(temporary); }, { once: true });
    form.addEventListener('change', (event) => {
      if (event.target.name === 'priority') form.querySelector('[data-priority-text]').textContent = PRIORITIES[event.target.value - 1];
    });
    dialog.querySelector('[data-delete]')?.addEventListener('click', () => removeRecord('items', record, 'Item'));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void withForm(form, async () => {
        status(form, 'Saving item…');
        const values = formRecord(form);
        values.price_checked_at = checkedAt;
        values.price_refresh_enabled = !form.elements.manual_price.checked;
        if (file.files[0]) {
          const upload = await sendFile(file.files[0]);
          form.elements.image_url.value = values.image_url = upload.url;
          file.value = '';
        }
        await api('/api/admin/items' + (record ? '/' + record.id : ''), { method: record ? 'PUT' : 'POST', body: values });
        await reload(record ? 'Item updated.' : 'Item added.');
      });
    });
  }

  function editCategory(id) {
    const record = data.categories.find((entry) => entry.id === id);
    const order = Math.min(999, Math.max(0, ...data.categories.map((entry) => entry.display_order)) + 10);
    const dialog = openEditor(record ? 'Edit category' : 'Add category', `<form class="editor-form">
      ${field('Category name', 'name', record?.name, 'required maxlength="35"')}
      ${field('Display order', 'display_order', record?.display_order ?? order, 'type="number" required min="0" max="999" step="1"')}
      ${buttons('Save category')}
      ${record ? '<button class="button danger" type="button" data-delete>Delete category</button>' : ''}</form>`);
    const form = dialog.querySelector('form');
    dialog.querySelector('[data-delete]')?.addEventListener('click', () => removeRecord('categories', record, 'Category'));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void withForm(form, async () => {
        status(form, 'Saving category…');
        await api('/api/admin/categories' + (record ? '/' + record.id : ''), { method: record ? 'PUT' : 'POST', body: formRecord(form) });
        await reload('Category saved.');
      });
    });
  }

  function renderAppearance(resetInputs = true) {
    if (resetInputs) activeTheme = structuredClone(data.draft ?? data.appearance);
    const { site, theme } = activeTheme;
    const colours = { background: 'Background', card: 'Cards', accent: 'Accent', text: 'Text', muted: 'Secondary text', border: 'Borders', inactive: 'Inactive controls' };
    const fonts = Object.entries(FONT_OPTIONS);
    $('#admin-section').innerHTML = `<div class="section-heading"><div><h2>Appearance</h2>
      <p class="muted">Preview edits and publish when they’re ready.</p></div></div>
      <div class="appearance-grid"><form id="appearance-form" class="studio-panel editor-form">
      <h3>Site text</h3>${field('Website title', 'title', site.title, 'required maxlength="75"')}
      <div class="form-grid">${field('Logo text', 'logo_text', site.logo_text, 'required maxlength="25"')}
      ${field('Theme name', 'theme_name', site.theme_name, 'required maxlength="40"')}</div>
      ${field('Subtitle', 'subtitle', site.subtitle, 'maxlength="200"')}
      ${area('Personal message', 'personal_message', site.personal_message, 2200)}
      ${area('Footer text', 'footer_text', site.footer_text, 200)}
      <h3>Theme</h3><div class="colour-grid">${Object.entries(colours).map(([key, label]) =>
        field(label, key, theme[key], 'type="color"')).join('')}</div>
      ${field('Border radius', 'radius', theme.radius, 'type="range" min="0" max="32" step="1"')}
      <div class="form-grid triple">${selectField('Heading font', 'heading_font', theme.heading_font, fonts)}
      ${selectField('Body font', 'body_font', theme.body_font, fonts)}
      ${selectField('Monospace font', 'mono_font', theme.mono_font, fonts)}</div>
      ${fileField('Upload background image')}
      ${field('Background image link', 'background_image', theme.background_image, 'placeholder="https://" maxlength="2048"')}
      ${field('Background image opacity', 'background_opacity', theme.background_opacity, 'type="range" min="0" max="1" step="0.05"')}
      <div class="form-actions"><button type="submit" value="published" class="button primary">Publish</button>
      <button type="submit" value="draft" class="button">Save draft</button></div>
      <button class="button" type="button" data-restore-theme>Restore EARTH-616</button>${notice()}</form>
      <div class="theme-preview-wrap"><h3>Live preview</h3><div class="theme-preview" data-theme-preview></div></div></div>`;
    const form = $('#appearance-form');
    const preview = $('[data-theme-preview]');
    let localImage = '';
    const readFields = () => {
      for (const key of Object.keys(DEFAULT_SITE)) activeTheme.site[key] = form.elements[key].value;
      for (const key of Object.keys(DEFAULT_THEME)) activeTheme.theme[key] = form.elements[key].value;
      applyPreview();
    };
    function applyPreview() {
      ThemeProvider(preview, activeTheme.theme);
      if (localImage) preview.style.setProperty('--background-image', `url("${localImage}")`);
      preview.innerHTML = `<div class="site-background"></div><div class="preview-content">
        <div class="wordmark">${html(activeTheme.site.logo_text)}</div>
        ${Header(activeTheme.site)}${PersonalMessage(activeTheme.site)}
        <div class="wishlist-card preview-card">${thumbnail('')}<div class="card-copy"><div class="card-category">TECH</div>
        <h3>Product name</h3><div class="card-meta">${Rank(4)}<span>$49.00 CAD</span></div></div></div>
        ${Footer(activeTheme.site)}</div>`;
    }
    form.addEventListener('input', (event) => { if (event.target.name !== 'file') readFields(); });
    form.elements.file.addEventListener('change', () => {
      if (localImage) URL.revokeObjectURL(localImage);
      localImage = form.elements.file.files[0] ? URL.createObjectURL(form.elements.file.files[0]) : '';
      applyPreview();
    });
    $('[data-restore-theme]').addEventListener('click', () => {
      if (localImage) URL.revokeObjectURL(localImage);
      activeTheme = { site: { ...activeTheme.site, theme_name: DEFAULT_SITE.theme_name }, theme: { ...DEFAULT_THEME } };
      renderAppearance(false);
      status($('#appearance-form'), 'EARTH-616 restored in the preview. Publish to make it live.');
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void withForm(form, async () => {
        readFields();
        status(form, 'Saving appearance…');
        if (form.elements.file.files[0]) {
          const uploaded = await sendFile(form.elements.file.files[0]);
          activeTheme.theme.background_image = form.elements.background_image.value = uploaded.url;
          form.elements.file.value = '';
          if (localImage) URL.revokeObjectURL(localImage);
          localImage = '';
        }
        const mode = event.submitter?.value || 'published';
        await api('/api/admin/appearance/' + mode, { method: 'PUT', body: activeTheme });
        await reload(mode === 'published' ? 'Appearance published.' : 'Private draft saved.');
      });
    });
    applyPreview();
  }

  function editDecoration(id) {
    const record = data.decorations.find((item) => item.id === id);
    const draft = { ...(record ?? blankDecoration) };
    const dialog = openEditor(record ? 'Edit decoration' : 'Add decoration', `<form class="editor-form">
      ${field('Name', 'name', draft.name, 'required maxlength="70"')}${fileField(record ? 'Replace image' : 'Decoration image')}
      ${DragPreview(draft)}
      <div class="form-grid triple">${selectField('Position', 'anchor', draft.anchor, Object.entries(ANCHORS))}
      ${field('Horizontal %', 'x', draft.x, 'type="number" required min="0" max="100" step="1"')}
      ${field('Vertical %', 'y', draft.y, 'type="number" required min="0" max="100" step="1"')}</div>
      <small class="muted">Drag to set a custom position. Decorations stay in the margins on desktop and in dedicated rows on smaller screens.</small>
      <div class="form-grid">${field('Size', 'size', draft.size, 'type="range" min="24" max="260" step="1"')}
      ${field('Opacity', 'opacity', draft.opacity, 'type="range" min="0" max="1" step="0.05"')}</div>
      <div class="form-grid">${field('Display order', 'display_order', draft.display_order, 'type="number" required min="0" max="999" step="1"')}
      <div class="checks"><label><input name="visible" type="checkbox" ${checked(draft.visible)}> Visible</label>
      <label><input name="mobile_visible" type="checkbox" ${checked(draft.mobile_visible)}> Show on mobile</label></div></div>
      ${buttons('Save decoration')}
      ${record ? '<button type="button" class="button danger" data-delete>Delete decoration</button>' : ''}</form>`);
    const form = dialog.querySelector('form');
    const preview = form.querySelector('[data-position-preview]');
    let temporary = '';
    const readValues = () => {
      Object.assign(draft, formRecord(form), { visible: form.elements.visible.checked, mobile_visible: form.elements.mobile_visible.checked });
      setDragImage(preview, draft, temporary);
    };
    form.addEventListener('input', (event) => {
      if (['x', 'y'].includes(event.target.name)) form.elements.anchor.value = 'custom';
      if (event.target.name !== 'file') readValues();
    });
    form.elements.file.addEventListener('change', () => {
      if (temporary) URL.revokeObjectURL(temporary);
      temporary = form.elements.file.files[0] ? URL.createObjectURL(form.elements.file.files[0]) : '';
      if (form.elements.file.files[0] && !form.elements.name.value) {
        form.elements.name.value = form.elements.file.files[0].name.replace(/\.[^.]+$/, '').slice(0, 70);
      }
      readValues();
    });
    dialog.addEventListener('close', () => { if (temporary) URL.revokeObjectURL(temporary); }, { once: true });
    bindDrag(preview, (x, y) => {
      form.elements.anchor.value = 'custom';
      form.elements.x.value = x;
      form.elements.y.value = y;
      readValues();
    }, () => draft);
    dialog.querySelector('[data-delete]')?.addEventListener('click', () => removeRecord('decorations', record, 'Decoration'));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void withForm(form, async () => {
        readValues();
        status(form, 'Saving decoration…');
        if (form.elements.file.files[0]) {
          const uploaded = await sendFile(form.elements.file.files[0]);
          draft.asset_url = uploaded.url;
          draft.asset_type = uploaded.type;
          form.elements.file.value = '';
          if (temporary) URL.revokeObjectURL(temporary);
          temporary = '';
          setDragImage(preview, draft);
        }
        if (!draft.asset_url) throw new Error('Choose a decoration image.');
        await api('/api/admin/decorations' + (record ? '/' + record.id : ''), { method: record ? 'PUT' : 'POST', body: draft });
        await reload('Decoration saved.');
      });
    });
  }

  root.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { dataset } = button;
    if ('refreshAll' in dataset) return refreshAllPrices(button);
    if (refreshingAll && !dataset.section) return;
    if (dataset.section) { section = dataset.section; feedback = ''; render(); }
    if ('editItem' in dataset) editItem(dataset.editItem);
    if ('editCategory' in dataset) editCategory(dataset.editCategory);
    if ('editDecoration' in dataset) editDecoration(dataset.editDecoration);
    if ('close' in dataset) $('#editor').close();
    if ('copyUrl' in dataset) {
      try { await navigator.clipboard.writeText(location.origin); status(root, 'Public link copied.'); }
      catch { status(root, 'Select the public link above to copy it manually.'); }
    }
    if ('logout' in dataset) {
      button.disabled = true;
      try {
        await api('/api/auth/logout', { method: 'POST' });
        data = undefined;
        renderLogin({ setup: false });
      } catch (failure) {
        status(root, failure.message, 'error');
        button.disabled = false;
      }
    }
  });
  await load();
}
