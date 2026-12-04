import { IMAGE_TYPES, MAX_IMAGE_BYTES, MEDIA_PATH, mediaUrl } from '../shared/config.js';
import { api, html } from './ui.js';

export const IMAGE_ACCEPT = IMAGE_TYPES.join(',');

export function imageFileProblem(file) {
  if (!IMAGE_TYPES.includes(file.type)) return 'Choose a PNG, JPEG, WebP or GIF image.';
  if (!file.size) return 'The image file is empty.';
  if (file.size > MAX_IMAGE_BYTES) return 'The image must be 8 MB or smaller.';
  return '';
}

export async function uploadImageFile(file) {
  const problem = imageFileProblem(file);
  if (problem) throw new Error(problem);
  const uploaded = await api('/api/admin/upload', {
    method: 'POST', body: file, headers: { 'content-type': file.type },
  });
  if (!MEDIA_PATH.test(uploaded?.url ?? '') || uploaded.type !== file.type) {
    throw new Error('The image upload could not be confirmed. Try again.');
  }
  return uploaded;
}

export function imageUploadField(label) {
  return `<div class="image-upload" data-image-upload>
    <label class="field image-drop-zone" data-image-drop>
      <span>${html(label)}</span>
      <input type="file" name="file" accept="${IMAGE_ACCEPT}">
      <small>Drop or paste an image · PNG, JPEG, WebP or GIF · 8 MB max</small>
    </label>
    <div class="image-selection" data-image-selection hidden>
      <small data-image-name></small>
      <button type="button" class="button" data-image-remove>Remove image</button>
    </div>
    <p class="form-status" data-image-status role="status"></p>
  </div>`;
}

export function bindImageUpload(form, dialog, { initial = {}, urlInput, onPreview, onSelect }) {
  const upload = form.querySelector('[data-image-upload]');
  const zone = upload.querySelector('[data-image-drop]');
  const picker = zone.querySelector('input');
  const selection = upload.querySelector('[data-image-selection]');
  const filename = upload.querySelector('[data-image-name]');
  const remove = upload.querySelector('[data-image-remove]');
  const message = upload.querySelector('[data-image-status]');
  const listeners = new AbortController();
  let current = initial;
  let file;
  let objectUrl = '';
  let uploaded;

  const storedUrl = () => urlInput ? urlInput.value.trim() : current.url || '';
  function report(text, error = false) {
    message.textContent = text;
    message.dataset.kind = error ? 'error' : '';
  }

  function preview() {
    selection.hidden = !file && !storedUrl();
    filename.textContent = file?.name ?? '';
    filename.hidden = !file;
    remove.textContent = file ? 'Remove selected file' : 'Remove image';
    onPreview(mediaUrl(storedUrl()), objectUrl);
  }

  function clearFile() {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = '';
    file = undefined;
    uploaded = undefined;
    picker.value = '';
  }

  function select(candidate, fromPicker = false) {
    const problem = imageFileProblem(candidate);
    if (problem) {
      picker.value = '';
      report(problem, true);
      return;
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (!fromPicker) picker.value = '';
    file = candidate;
    uploaded = undefined;
    objectUrl = URL.createObjectURL(file);
    report('');
    onSelect?.(file);
    preview();
  }

  picker.addEventListener('change', () => {
    if (!form.dataset.busy && picker.files[0]) select(picker.files[0], true);
  });

  const hasFiles = (event) => Array.from(event.dataTransfer?.types ?? []).includes('Files');
  zone.addEventListener('dragover', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    if (form.dataset.busy) return;
    event.dataTransfer.dropEffect = 'copy';
    zone.dataset.dragOver = 'true';
  });
  zone.addEventListener('dragleave', (event) => {
    if (!event.relatedTarget || !zone.contains(event.relatedTarget)) delete zone.dataset.dragOver;
  });
  zone.addEventListener('drop', (event) => {
    if (!hasFiles(event) && !event.dataTransfer?.files.length) return;
    event.preventDefault();
    delete zone.dataset.dragOver;
    if (form.dataset.busy) return;
    const files = event.dataTransfer.files;
    if (files.length !== 1) {
      report('Drop one image file at a time.', true);
      return;
    }
    select(files[0]);
  });

  dialog.addEventListener('paste', (event) => {
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const image = Array.from(clipboard.files ?? []).find((entry) => entry.type.startsWith('image/')) ??
      Array.from(clipboard.items ?? []).find((entry) => entry.kind === 'file' && entry.type.startsWith('image/'))?.getAsFile();
    if (!image || (urlInput && event.target === urlInput && clipboard.getData('text/plain').trim())) return;
    event.preventDefault();
    if (!form.dataset.busy) select(image);
  }, { signal: listeners.signal });

  urlInput?.addEventListener('input', () => {
    if (form.dataset.busy) return;
    clearFile();
    report('');
    preview();
  });

  remove.addEventListener('click', () => {
    if (form.dataset.busy) return;
    if (file) clearFile();
    else if (urlInput) urlInput.value = '';
    else current = {};
    report('');
    preview();
    if (selection.hidden) picker.focus();
  });

  dialog.addEventListener('close', () => {
    clearFile();
    listeners.abort();
  }, { once: true });

  preview();
  return {
    preview,
    async resolve() {
      if (!file) return { url: storedUrl(), type: current.type };
      if (uploaded) return uploaded;
      zone.setAttribute('aria-busy', 'true');
      picker.disabled = true;
      if (urlInput) urlInput.readOnly = true;
      report('Uploading image…');
      try {
        uploaded = await uploadImageFile(file);
        report('');
        return uploaded;
      } finally {
        if (!uploaded) report('');
        picker.disabled = false;
        if (urlInput) urlInput.readOnly = false;
        zone.removeAttribute('aria-busy');
      }
    },
  };
}
