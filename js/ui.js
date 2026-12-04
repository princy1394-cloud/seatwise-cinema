/**
 * DOM views for seats and the array inspector.
 * Every user-provided value is written with textContent (or as an attribute),
 * never interpolated into innerHTML.
 */

import {
  AVAILABLE,
  BOOKED,
  LAYOUT,
  SEAT_STATES,
  SELECTED,
  indexToCell,
  money,
  seatLabel
} from './data.js';

let toastTimer = null;

export function setTicketBadge(count) {
  document.querySelectorAll('[data-ticket-count]').forEach(element => {
    element.textContent = String(count);
    element.hidden = !count;
  });
}

export function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 4400);
}

export function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (className) node.className = className;
  return node;
}

function makeRowLabel(row) {
  const label = document.createElement('span');
  label.className = 'row-label';
  label.setAttribute('aria-hidden', 'true');
  label.textContent = String.fromCharCode(65 + row);
  return label;
}

function makeMark() {
  const mark = document.createElement('span');
  mark.className = 'seat-mark';
  mark.setAttribute('aria-hidden', 'true');
  return mark;
}

/**
 * Render the seat buttons for a layout.
 * @returns {HTMLButtonElement[]} buttons indexed by flat seat index
 */
export function buildSeatGrid(container, onToggle, layout = LAYOUT) {
  const template = document.getElementById('seat-icon-template');
  const total = layout.rows * layout.cols;
  const buttons = new Array(total);
  container.replaceChildren();

  for (let row = 0; row < layout.rows; row += 1) {
    const line = document.createElement('div');
    line.className = 'seat-row';
    line.append(makeRowLabel(row));

    for (let col = 0; col < layout.cols; col += 1) {
      if (col === layout.aisleAfter) {
        const aisle = document.createElement('span');
        aisle.className = 'aisle';
        aisle.setAttribute('aria-hidden', 'true');
        line.append(aisle);
      }

      const index = row * layout.cols + col;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'seat';
      button.dataset.index = String(index);
      if (template) button.append(template.content.cloneNode(true));
      button.append(makeMark());
      button.addEventListener('click', () => onToggle(index));
      buttons[index] = button;
      line.append(button);
    }

    line.append(makeRowLabel(row));
    container.append(line);
  }

  container.addEventListener('keydown', event => {
    const keys = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -layout.cols,
      ArrowDown: layout.cols
    };
    const delta = keys[event.key];
    if (!delta) return;
    const active = event.target instanceof Element ? event.target.closest('.seat') : null;
    if (!active) return;

    let next = Number(active.dataset.index) + delta;
    while (next >= 0 && next < total && buttons[next].disabled) next += delta;
    if (next < 0 || next >= total) return;

    event.preventDefault();
    buttons[next].focus();
  });

  return buttons;
}

export function paintSeats(store, buttons) {
  buttons.forEach((button, index) => {
    const [row, col] = indexToCell(index, store.layout.cols);
    const state = store.grid[row][col];

    button.classList.toggle('selected', state === SELECTED);
    button.classList.toggle('booked', state === BOOKED);
    button.disabled = state === BOOKED;
    button.setAttribute('aria-pressed', String(state === SELECTED));
    button.setAttribute('aria-label', `Seat ${seatLabel(row, col)}, ${SEAT_STATES[state]}`);

    const mark = button.querySelector('.seat-mark');
    if (mark) mark.textContent = state === SELECTED ? '✓' : state === BOOKED ? '×' : '';
  });
}

/**
 * Paint the booking summary. `refs` may leave out the array fields.
 */
export function renderSelection(store, refs, onRemove) {
  const count = store.selected.length;
  const subtotal = money(store.subtotal);
  const max = store.maxSeats;

  if (refs.availableCount) refs.availableCount.textContent = String(store.availableCount);
  if (refs.selectionCount) refs.selectionCount.textContent = `${count} of ${max} selected`;
  if (refs.quantity) refs.quantity.textContent = `× ${count}`;
  if (refs.subtotal) refs.subtotal.textContent = subtotal;

  if (refs.total) {
    refs.total.replaceChildren(
      document.createTextNode(subtotal),
      Object.assign(document.createElement('span'), { textContent: '.00' })
    );
  }

  if (refs.clear) refs.clear.disabled = count === 0;

  if (refs.reserve) {
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    refs.reserve.replaceChildren(
      document.createTextNode(count ? 'Reserve my seats' : 'Select seats to continue'),
      arrow
    );
    refs.reserve.disabled = count === 0;
  }

  if (!refs.selectedSeats) return;
  refs.selectedSeats.replaceChildren();
  if (!count) {
    const empty = document.createElement('p');
    empty.className = 'empty-selection';
    empty.append(
      'A great night starts with a seat.',
      document.createElement('br'),
      'Pick yours from the map.'
    );
    refs.selectedSeats.append(empty);
    return;
  }

  store.selectedSorted.forEach(index => {
    const [row, col] = indexToCell(index, store.layout.cols);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'seat-chip';
    chip.setAttribute('aria-label', `Remove seat ${seatLabel(row, col)}`);
    chip.append(document.createTextNode(seatLabel(row, col)));
    const close = document.createElement('span');
    close.setAttribute('aria-hidden', 'true');
    close.textContent = '×';
    chip.append(close);
    chip.addEventListener('click', () => onRemove(index));
    refs.selectedSeats.append(chip);
  });
}

/** Build the flat array strip used by the array inspector. */
export function buildArrayStrip(container, layout = LAYOUT) {
  const total = layout.rows * layout.cols;
  const cells = new Array(total);
  const fragment = document.createDocumentFragment();
  container.replaceChildren();

  for (let index = 0; index < total; index += 1) {
    const [row, col] = indexToCell(index, layout.cols);
    const cell = document.createElement('span');
    cell.className = 'array-cell';
    cell.dataset.state = String(AVAILABLE);

    const label = document.createElement('span');
    label.className = 'array-cell-label';
    label.textContent = seatLabel(row, col);

    const value = document.createElement('span');
    value.className = 'array-cell-value';
    value.textContent = String(AVAILABLE);

    cell.append(label, value);
    cells[index] = cell;
    fragment.append(cell);
  }

  container.append(fragment);
  return cells;
}

export function paintArray(store, cells, refs) {
  cells.forEach((cell, index) => {
    const [row, col] = indexToCell(index, store.layout.cols);
    const state = store.grid[row][col];
    cell.dataset.state = String(state);
    const value = cell.querySelector('.array-cell-value');
    if (value) value.textContent = String(state);
    cell.title = `index ${index} · seat ${seatLabel(row, col)} · ${SEAT_STATES[state]}`;
  });

  if (refs.elements) refs.elements.textContent = String(store.totalSeats);
  if (refs.available) refs.available.textContent = String(store.availableCount);
  if (refs.booked) refs.booked.textContent = String(store.bookedCount);
  if (refs.selected) refs.selected.textContent = String(store.selected.length);
  if (refs.total) refs.total.textContent = money(store.subtotal);

  const first = store.firstAvailableIndex;
  if (refs.first) {
    refs.first.textContent =
      first === -1
        ? 'none'
        : (() => {
            const [row, col] = indexToCell(first, store.layout.cols);
            return `index ${first} → ${seatLabel(row, col)}`;
          })();
  }
}
