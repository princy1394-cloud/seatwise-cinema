/**
 * Safe persistence for reservations.
 *
 * Everything read from localStorage is untrusted: it is parsed defensively,
 * every field is validated, seat indexes are bounds-checked, duplicates are
 * rejected, and the number of records is capped. Names are normalized so the
 * view can render them with textContent only.
 */

import {
  INITIAL_BOOKED,
  LAYOUT,
  MAX_RESERVATIONS,
  MAX_SEATS,
  NAME_MAX,
  STORAGE_KEY,
  cellToIndex,
  isValidCell
} from './data.js';

const ID_PATTERN = /^SW-[A-Z0-9]{6,10}$/;
const MAX_BYTES = 64 * 1024;

/** Trim, collapse whitespace, strip control characters, cap length. */
export function cleanName(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX);
}

function normalizeReservation(entry, occupied) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  if (typeof entry.id !== 'string' || !ID_PATTERN.test(entry.id)) return null;

  const name = cleanName(entry.name);
  if (!name) return null;

  if (!Array.isArray(entry.seats)) return null;
  if (entry.seats.length < 1 || entry.seats.length > MAX_SEATS) return null;

  const seats = [];
  const indexes = [];

  for (const seat of entry.seats) {
    if (!Array.isArray(seat) || seat.length !== 2) return null;
    const [row, col] = seat;
    if (!isValidCell(row, col)) return null;
    const index = cellToIndex(row, col);
    if (indexes.includes(index)) return null;
    indexes.push(index);
    seats.push([row, col]);
  }

  if (indexes.some(index => occupied.includes(index))) return null;

  const createdAt =
    typeof entry.createdAt === 'string' && !Number.isNaN(Date.parse(entry.createdAt))
      ? entry.createdAt
      : new Date(0).toISOString();

  return { id: entry.id, name, seats, createdAt };
}

/**
 * @returns {{records: Array, error: null|'storage'|'corrupt', skipped?: number}}
 */
export function loadReservations() {
  let raw;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { records: [], error: 'storage' };
  }

  if (raw === null) return { records: [], error: null };
  if (raw.length > MAX_BYTES) return { records: [], error: 'corrupt' };

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { records: [], error: 'corrupt' };
  }

  if (!Array.isArray(parsed)) return { records: [], error: 'corrupt' };

  const occupied = [...INITIAL_BOOKED];
  const ids = [];
  const records = [];
  let skipped = 0;

  for (const entry of parsed) {
    if (records.length >= MAX_RESERVATIONS) {
      skipped += 1;
      continue;
    }
    const record = normalizeReservation(entry, occupied);
    if (!record || ids.includes(record.id)) {
      skipped += 1;
      continue;
    }
    record.seats.forEach(([row, col]) => occupied.push(cellToIndex(row, col)));
    ids.push(record.id);
    records.push(record);
  }

  return { records, error: null, skipped };
}

export function saveReservations(records) {
  if (!Array.isArray(records) || records.length > MAX_RESERVATIONS) return false;
  try {
    const serialized = JSON.stringify(records);
    if (serialized.length > MAX_BYTES) return false;
    window.localStorage.setItem(STORAGE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

/** Short, human-readable booking reference: SW-8F3A91C2D4. */
export function makeBookingId() {
  const bytes = new Uint8Array(5);
  if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  const code = Array.from(bytes, byte =>
    byte.toString(16).padStart(2, '0').toUpperCase()
  ).join('');
  return `SW-${code}`;
}
