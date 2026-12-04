import { ANCHORS, mediaUrl } from '../shared/config.js';
import { html } from './ui.js';

const anchorCoordinates = {
  'top-left': [0, 9], 'top-right': [100, 9], 'bottom-left': [0, 92], 'bottom-right': [100, 92],
  header: [100, 22], footer: [0, 98],
};

export function coordinates(decoration) {
  return anchorCoordinates[decoration.anchor] ?? [Number(decoration.x), Number(decoration.y)];
}

function decorationImage(decoration) {
  return `<img src="${html(mediaUrl(decoration.asset_url))}" alt="" draggable="false">`;
}

export function DecorationLayer(decorations) {
  const visible = decorations.filter((item) => item.visible && mediaUrl(item.asset_url));
  const images = visible.map((item) => {
    const [x, y] = coordinates(item);
    const left = x < 50;
    const desktopCross = left ? x * 2 : (100 - x) * 2;
    const motion = ['image/gif', 'image/webp', 'image/png'].includes(item.asset_type) ? 'potential-motion' : '';
    return `<div class="decoration ${left ? 'rail-left' : 'rail-right'} ${motion}"
      style="--cross:${desktopCross}%;--y:${y}%;--size:${Number(item.size)}px;--alpha:${Number(item.opacity)}">
      ${decorationImage(item)}</div>`;
  });
  const mobile = (top) => visible.filter((item) => item.mobile_visible && (coordinates(item)[1] < 50) === top)
    .map((item) => `<span class="${item.asset_type === 'image/jpeg' ? '' : 'potential-motion'}"
      style="--size:${Number(item.size)}px;--alpha:${Number(item.opacity)}">${decorationImage(item)}</span>`).join('');
  const upper = mobile(true);
  const lower = mobile(false);
  return {
    desktop: images.length ? `<div class="decor-layer" aria-hidden="true">${images.join('')}</div>` : '',
    header: upper ? `<div class="mobile-decorations" aria-hidden="true">${upper}</div>` : '',
    footer: lower ? `<div class="mobile-decorations" aria-hidden="true">${lower}</div>` : '',
  };
}

export function DragPreview(decoration) {
  const [x, y] = coordinates(decoration);
  return `<div class="position-preview" data-position-preview>
    <div class="preview-wire" aria-hidden="true"><div></div><div></div><div></div><div></div></div>
    <button type="button" class="drag-decoration" data-drag aria-label="Move decoration. Use arrow keys or drag."
      style="--x:${x}%;--y:${y}%;--size:${Number(decoration.size)}px;--alpha:${Number(decoration.opacity)}"
      ${decoration.asset_url ? '' : 'hidden'}>${decoration.asset_url ? decorationImage(decoration) : ''}</button>
  </div>`;
}

export function setDragImage(preview, decoration, temporary = '') {
  const button = preview.querySelector('[data-drag]');
  const [x, y] = coordinates(decoration);
  const source = temporary || mediaUrl(decoration.asset_url);
  button.hidden = !source;
  if (button.querySelector('img')?.getAttribute('src') !== source) {
    button.innerHTML = source ? `<img src="${html(source)}" alt="" draggable="false">` : '';
  }
  button.style.setProperty('--x', x + '%');
  button.style.setProperty('--y', y + '%');
  button.style.setProperty('--size', Number(decoration.size) + 'px');
  button.style.setProperty('--alpha', Number(decoration.opacity));
}

export function bindDrag(preview, change, getDecoration) {
  const button = preview.querySelector('[data-drag]');
  const clamp = (value) => Math.max(0, Math.min(100, Math.round(value)));
  let pointer;
  const move = (event) => {
    if (event.pointerId !== pointer) return;
    const box = preview.getBoundingClientRect();
    change(clamp((event.clientX - box.left) / box.width * 100), clamp((event.clientY - box.top) / box.height * 100));
  };
  button.addEventListener('pointerdown', (event) => {
    pointer = event.pointerId;
    button.setPointerCapture(pointer);
  });
  button.addEventListener('pointermove', move);
  button.addEventListener('pointerup', () => { pointer = undefined; });
  button.addEventListener('lostpointercapture', () => { pointer = undefined; });
  button.addEventListener('keydown', (event) => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    const [x, y] = coordinates(getDecoration());
    change(clamp(x + direction[0] * 2), clamp(y + direction[1] * 2));
  });
}
