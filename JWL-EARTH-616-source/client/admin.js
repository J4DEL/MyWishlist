import { ANCHORS, DEFAULT_SITE, DEFAULT_THEME, FONT_OPTIONS, PRIORITIES } from '../shared/config.js';
import { bindDrag, coordinates, DragPreview, setDragImage } from './decorations.js';
import { Footer, Header, PersonalMessage } from './layout.js';
import { bindImageUpload, IMAGE_ACCEPT, imageUploadField, uploadImageFile } from './image-upload.js';
import { ThemeProvider } from './theme.js';
import { announce, api, bindImageFallback, html, icon, options, status, thumbnail, withForm } from './ui.js';
import { priceLabel, Rank } from './wishlist.js';

const sections = ['Wishlist', 'Appearance', 'Decorations', 'Settings'];
const blankItem = { name: '', product_url: '', price: '', currency: 'CAD', category_id: '', priority: 3, notes: '', image_url: '' };
const blankDecoration = { name: '', anchor: 'top-right', x: 100, y: 9, size: 96, opacity: 1, visible: true, mobile_visible: true, display_order: 0 };

function field(label, name, value, attributes = '') {
  return `<label class="field"><span>${label}</span><input name="${name}" value="${html(value)}" ${attributes}></label>`;
}

function decorationSetting(label, name, value, unit, min, max, step) {
  const id = `decoration-${name}`;
  const attributes = `min="${min}" max="${max}" step="${step}"`;
  return `<div class="field decoration-setting">
    <label for="${id}-slider">${label}</label><output data-display="${name}" aria-live="off">${value}${unit}</output>
    <input type="range" id="${id}-slider" value="${value}" ${attributes}>
    <input type="number" name="${name}" value="${value}" ${attributes} required
      inputmode="${step === '1' ? 'numeric' : 'decimal'}" aria-label="${label} (${unit.trim()})">
  </div>`;
}

function boundedNumber(input, previous) {
  const value = input.valueAsNumber;
  if (!Number.isFinite(value)) return previous;
  const adjusted = input.step === '1' ? Math.round(value) : value;
  return Math.max(Number(input.min), Math.min(Number(input.max), adjusted));
}

function selectField(label, name, selected, choices) {
  return `<label class="field"><span>${label}</span><span class="select-wrap">
    <select name="${name}">${options(choices, selected)}</select>${icon('chevron')}</span></label>`;
}

function area(label, name, value, limit) {
  return `<label class="field"><span>${label}</span><textarea name="${name}" rows="3" maxlength="${limit}">${html(value)}</textarea></label>`;
}

function fileField(label) {
  return `<label class="field"><span>${label}</span><input type="file" name="file" accept="${IMAGE_ACCEPT}"><small>PNG, JPEG, GIF or WebP up to 8 MB</small></label>`;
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
      <button class="button primary" data-edit-item>${icon('plus')} Add item</button></div>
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
    dialog.oncancel = (event) => {
      if (dialog.querySelector('form')?.dataset.busy) event.preventDefault();
    };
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
    const item = { ...(record ?? blankItem), price: record?.price == null ? '' : (record.price / 100).toFixed(2) };
    const categories = [['', 'Uncategorized'], ...data.categories.map((category) => [category.id, category.name])];
    const dialog = openEditor(record ? 'Edit item' : 'Add item', `<form class="editor-form">
      ${field('Product name', 'name', item.name, 'required maxlength="140"')}
      ${field('Product link', 'product_url', item.product_url, 'type="url" required maxlength="2048"')}
      <div class="form-grid triple">
        ${field('Price', 'price', item.price, 'type="number" inputmode="decimal" min="0" max="10000000" step="0.01"')}
        ${field('Currency', 'currency', item.currency, 'required maxlength="3" pattern="[A-Za-z]{3}"')}
        ${selectField('Category', 'category_id', item.category_id ?? '', categories)}
      </div>
      <fieldset class="priority-field"><legend>Desire ranking</legend>
        <div class="priority-picker">${PRIORITIES.map((name, index) => `<label title="${html(name)}"><input type="radio" name="priority" value="${index + 1}" ${checked(item.priority === index + 1)}><span>${index + 1}</span></label>`).join('')}</div>
        <small data-priority-text>${html(PRIORITIES[item.priority - 1])}</small></fieldset>
      <div class="image-controls"><div data-image-preview></div><div class="image-controls-fields">
        ${imageUploadField('Product image')}
        ${field('Or use an image link', 'image_url', item.image_url, 'maxlength="2048" placeholder="https://"')}
      </div></div>
      ${area('Notes', 'notes', item.notes, 1600)}
      ${buttons(record ? 'Save changes' : 'Add item')}
      ${record ? '<button class="button danger" type="button" data-delete>Delete item</button>' : ''}</form>`);
    const form = dialog.querySelector('form');
    const preview = form.querySelector('[data-image-preview]');
    const uploader = bindImageUpload(form, dialog, {
      urlInput: form.elements.image_url,
      onPreview(url, temporary) {
        preview.innerHTML = temporary
          ? `<span class="thumb"><img src="${html(temporary)}" alt="Product image preview"></span>`
          : thumbnail(url);
        bindImageFallback(preview);
      },
    });
    form.addEventListener('change', (event) => {
      if (event.target.name === 'priority') form.querySelector('[data-priority-text]').textContent = PRIORITIES[event.target.value - 1];
    });
    dialog.querySelector('[data-delete]')?.addEventListener('click', () => removeRecord('items', record, 'Item'));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void withForm(form, async () => {
        status(form, 'Saving item…');
        const values = formRecord(form);
        values.image_url = (await uploader.resolve()).url;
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
          const uploaded = await uploadImageFile(form.elements.file.files[0]);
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
    [draft.x, draft.y] = coordinates(draft);
    const dialog = openEditor(record ? 'Edit decoration' : 'Add decoration', `<form class="editor-form">
      ${field('Name', 'name', draft.name, 'required maxlength="70"')}${imageUploadField('Decoration image')}
      ${DragPreview()}
      <div class="form-grid triple">${selectField('Position', 'anchor', draft.anchor, Object.entries(ANCHORS))}
      ${field('Horizontal %', 'x', draft.x, 'type="number" required min="0" max="100" step="any" inputmode="decimal"')}
      ${field('Vertical %', 'y', draft.y, 'type="number" required min="0" max="100" step="any" inputmode="decimal"')}</div>
      <small class="muted">Drag the image in the scaled preview. Vertical position chooses a row above the title, above the wishlist, or by the footer.</small>
      <div class="form-grid">${decorationSetting('Size', 'size', draft.size, ' px', 24, 260, '1')}
      ${decorationSetting('Opacity', 'opacity_percent', +(draft.opacity * 100).toFixed(10), '%', 0, 100, 'any')}</div>
      <div class="form-grid">${field('Display order', 'display_order', draft.display_order, 'type="number" required min="0" max="999" step="1"')}
      <div class="checks"><label><input name="visible" type="checkbox" ${checked(draft.visible)}> Visible</label>
      <label><input name="mobile_visible" type="checkbox" ${checked(draft.mobile_visible)}> Show on mobile</label></div></div>
      ${buttons('Save decoration')}
      ${record ? '<button type="button" class="button danger" data-delete>Delete decoration</button>' : ''}</form>`);
    const form = dialog.querySelector('form');
    const preview = form.querySelector('[data-position-preview]');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const uploader = bindImageUpload(form, dialog, {
      initial: { url: draft.asset_url, type: draft.asset_type },
      onSelect(file) {
        if (!form.elements.name.value) form.elements.name.value = file.name.replace(/\.[^.]+$/, '').slice(0, 70);
      },
      onPreview(url, temporary) {
        setDragImage(preview, { ...draft, asset_url: url }, temporary, motion.matches);
      },
    });
    motion.addEventListener('change', uploader.preview);
    dialog.addEventListener('close', () => motion.removeEventListener('change', uploader.preview), { once: true });

    for (const [name, key, unit, scale] of [['size', 'size', ' px', 1], ['opacity_percent', 'opacity', '%', 100]]) {
      const input = form.elements[name];
      const slider = form.querySelector(`#decoration-${name}-slider`);
      const display = form.querySelector(`[data-display="${name}"]`);
      const update = (source) => {
        const value = boundedNumber(source, +(draft[key] * scale).toFixed(10));
        slider.value = value;
        draft[key] = value / scale;
        display.value = value + unit;
        uploader.preview();
        return value;
      };
      slider.addEventListener('input', () => { input.value = update(slider); });
      input.addEventListener('input', () => update(input));
      input.addEventListener('blur', () => { input.value = update(input); });
    }

    const writeCoordinates = (x, y) => {
      draft.x = form.elements.x.value = x;
      draft.y = form.elements.y.value = y;
      uploader.preview();
    };
    form.elements.anchor.addEventListener('change', () => {
      draft.anchor = form.elements.anchor.value;
      writeCoordinates(...coordinates(draft));
    });
    for (const axis of ['x', 'y']) {
      const input = form.elements[axis];
      input.addEventListener('input', () => {
        draft.anchor = form.elements.anchor.value = 'custom';
        draft[axis] = boundedNumber(input, draft[axis]);
        uploader.preview();
      });
      input.addEventListener('blur', () => { input.value = draft[axis]; });
    }
    bindDrag(preview, (x, y) => {
      draft.anchor = form.elements.anchor.value = 'custom';
      writeCoordinates(x, y);
    }, () => draft);
    dialog.querySelector('[data-delete]')?.addEventListener('click', () => removeRecord('decorations', record, 'Decoration'));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void withForm(form, async () => {
        status(form, 'Saving decoration…');
        const image = await uploader.resolve();
        if (!image.url) throw new Error('Choose a decoration image.');
        const body = {
          ...draft, asset_url: image.url, asset_type: image.type,
          name: form.elements.name.value, display_order: form.elements.display_order.value,
          visible: form.elements.visible.checked, mobile_visible: form.elements.mobile_visible.checked,
        };
        await api('/api/admin/decorations' + (record ? '/' + record.id : ''), { method: record ? 'PUT' : 'POST', body });
        await reload('Decoration saved.');
      });
    });
  }

  root.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { dataset } = button;
    if (dataset.section) { section = dataset.section; feedback = ''; render(); }
    if ('editItem' in dataset) editItem(dataset.editItem);
    if ('editCategory' in dataset) editCategory(dataset.editCategory);
    if ('editDecoration' in dataset) editDecoration(dataset.editDecoration);
    if ('close' in dataset) {
      const dialog = $('#editor');
      if (!dialog.querySelector('form')?.dataset.busy) dialog.close();
    }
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
