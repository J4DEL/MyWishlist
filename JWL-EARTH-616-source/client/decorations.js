import { mediaUrl } from '../shared/config.js';
import { html } from './ui.js';

const anchorCoordinates = {
  'top-left': [0, 9], 'top-right': [100, 9], 'bottom-left': [0, 92], 'bottom-right': [100, 92],
  header: [100, 22], footer: [0, 98],
};

const rows = [
  { name: 'top', start: 0, end: 33 },
  { name: 'middle', start: 33, end: 67 },
  { name: 'bottom', start: 67, end: 100 },
];

export function coordinates(decoration) {
  return anchorCoordinates[decoration.anchor] ?? [Number(decoration.x), Number(decoration.y)];
}

export function decorationPlacement(decoration) {
  const [x, y] = coordinates(decoration);
  const row = y < rows[1].start ? rows[0] : y < rows[2].start ? rows[1] : rows[2];
  return { row: row.name, x, offset: (y - row.start) / (row.end - row.start) };
}

function imageMarkup(source, reducedMotion) {
  return reducedMotion
    ? `<canvas data-still-src="${html(source)}" aria-hidden="true"></canvas>`
    : `<img src="${html(source)}" alt="" draggable="false">`;
}

export function bindStillFrames(root) {
  for (const canvas of root.querySelectorAll('canvas[data-still-src]')) {
    const image = new Image();
    image.onload = () => {
      if (!canvas.isConnected) return;
      // Canvas uses the default image or first frame of an animated source.
      const scale = Math.min(1, 520 / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    image.src = canvas.dataset.stillSrc;
  }
}

export function DecorationLayer(decorations, { mobile, reducedMotion }) {
  const markup = { top: [], middle: [], bottom: [] };
  for (const item of decorations) {
    const source = mediaUrl(item.asset_url);
    if (!source || !item.visible || (mobile && !item.mobile_visible)) continue;
    const { row, x, offset } = decorationPlacement(item);
    markup[row].push(`<div class="decoration-slot" style="--x:${x}%;--offset:${offset};--size:${Number(item.size)}px;--alpha:${Number(item.opacity)}">
      <div class="decoration-art">${imageMarkup(source, reducedMotion)}</div></div>`);
  }
  return Object.fromEntries(rows.map(({ name }) => [name, markup[name].join('')]));
}

export function DragPreview() {
  return `<div class="position-preview" data-position-preview>
    <div class="decoration-stage" data-row="top">
      <div class="decoration-slot" data-drag-slot hidden>
        <button type="button" class="decoration-art drag-decoration" data-drag aria-label="Move decoration. Use arrow keys or drag."></button>
      </div>
    </div>
    <div class="preview-wire preview-header" aria-hidden="true"></div>
    <div class="decoration-stage" data-row="middle"></div>
    <div class="preview-wire preview-catalog" aria-hidden="true"></div>
    <div class="decoration-stage" data-row="bottom"></div>
    <div class="preview-wire preview-footer" aria-hidden="true"></div>
  </div>`;
}

export function setDragImage(preview, decoration, temporary, reducedMotion) {
  const slot = preview.querySelector('[data-drag-slot]');
  const button = slot.querySelector('[data-drag]');
  const { row, x, offset } = decorationPlacement(decoration);
  const source = temporary || mediaUrl(decoration.asset_url);
  const stage = preview.querySelector(`[data-row="${row}"]`);
  const focused = document.activeElement === button;
  slot.hidden = !source;
  if (slot.parentElement !== stage) {
    stage.append(slot);
    if (focused) button.focus({ preventScroll: true });
  }
  const shownSource = reducedMotion
    ? button.querySelector('canvas')?.dataset.stillSrc
    : button.querySelector('img')?.getAttribute('src');
  if (shownSource !== source) {
    button.innerHTML = source ? imageMarkup(source, reducedMotion) : '';
    bindStillFrames(button);
  }
  preview.style.setProperty('--size', Number(decoration.size) + 'px');
  slot.style.setProperty('--x', x + '%');
  slot.style.setProperty('--offset', offset);
  slot.style.setProperty('--alpha', Number(decoration.opacity));
}

export function bindDrag(preview, change, getDecoration) {
  const button = preview.querySelector('[data-drag]');
  const stages = rows.map((row) => preview.querySelector(`[data-row="${row.name}"]`));
  const clamp = (value) => Math.max(0, Math.min(100, Math.round(value)));
  let drag;
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    const box = button.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX - box.left, y: event.clientY - box.top };
    preview.setPointerCapture(drag.id);
    button.focus({ preventScroll: true });
    event.preventDefault();
  });
  preview.addEventListener('pointermove', (event) => {
    if (event.pointerId !== drag?.id) return;
    const width = button.getBoundingClientRect().width;
    const top = event.clientY - drag.y;
    const bands = stages.map((stage, index) => {
      const box = stage.getBoundingClientRect();
      const travel = box.height - width;
      const offset = Math.max(0, Math.min(travel, top - box.top));
      return { box, row: rows[index], offset, travel, distance: Math.abs(top - box.top - offset) };
    });
    const band = bands.reduce((nearest, candidate) => candidate.distance < nearest.distance ? candidate : nearest);
    const { box, row, offset, travel } = band;
    const x = box.width > width ? clamp((event.clientX - drag.x - box.left) / (box.width - width) * 100) : 50;
    // The last coordinate in each row must still resolve to that row.
    const y = Math.min(row.end === 100 ? 100 : row.end - 1, Math.round(row.start + offset / travel * (row.end - row.start)));
    change(x, y);
  });
  preview.addEventListener('lostpointercapture', () => { drag = undefined; });
  button.addEventListener('keydown', (event) => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    const [x, y] = coordinates(getDecoration());
    change(clamp(x + direction[0] * 2), clamp(y + direction[1] * 2));
  });
}
