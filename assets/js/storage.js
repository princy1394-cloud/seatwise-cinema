/**
 * Storage primitives and record validation.
 *
 * localStorage is untrusted input: everything read back is parsed defensively,
 * every field is type-checked, ranges are enforced and text is normalised before
 * it reaches the DOM. Writes are size-limited so a corrupt entry cannot wedge a
 * page. If storage is blocked (private mode, quota), an in-memory fallback keeps
 * the demo usable for the current tab.
 */

import { MAX_SEATS, NAME_MAX } from './data.js';

const MAX_VALUE_BYTES = 256 * 1024;
const memory = new Map();
let storageBlocked = false;

export const BOOKING_ID_PATTERN = /^SW-[A-Z0-9]{6,10}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,40}$/;

export function isStorageBlocked() {
  return storageBlocked;
}

/** Read a stored JSON value, or the fallback when absent/invalid. */
export function readJSON(key, fallback) {
  let raw;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    storageBlocked = true;
    return memory.has(key) ? memory.get(key) : fallback;
  }

  if (raw === null) return fallback;
  if (raw.length > MAX_VALUE_BYTES) return fallback;

  try {
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    const serialized = JSON.stringify(value);
    if (serialized.length > MAX_VALUE_BYTES) return false;
    window.localStorage.setItem(key, serialized);
    return true;
  } catch {
    storageBlocked = true;
    memory.set(key, value);
    return true;
  }
}

export function removeKey(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    memory.delete(key);
  }
}

/* ------------------------------------------------------------------ text -- */

/** Trim, collapse whitespace, strip control characters and cap the length. */
export function cleanText(value, max = NAME_MAX) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** The name printed on a ticket. */
export const cleanName = value => cleanText(value, NAME_MAX);

export const cleanEmail = value =>
  typeof value === 'string' ? value.trim().toLowerCase().slice(0, 120) : '';

export const isValidEmail = value => EMAIL_PATTERN.test(cleanEmail(value));

export const isValidRecordId = value =>
  typeof value === 'string' && ID_PATTERN.test(value);

export const slugify = value =>
  cleanText(value, 60)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

/* ------------------------------------------------------------- passwords -- */

const PBKDF2_ITERATIONS = 120000;

const bytesToBase64 = bytes => {
  let binary = '';
  bytes.forEach(byte => {
    binary += String.fromCharCode(byte);
  });
  return window.btoa(binary);
};

const base64ToBytes = value => {
  const binary = window.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
};

export function randomBytes(length) {
  const bytes = new Uint8Array(length);
  if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return bytes;
}

/**
 * PBKDF2-SHA256 with a per-user salt. Real password hashing, done in the
 * browser because this build has no server — see README for the limitation.
 */
export async function hashPassword(password, saltBase64) {
  const salt = saltBase64 ? base64ToBytes(saltBase64) : randomBytes(16);
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await window.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return { salt: bytesToBase64(salt), hash: bytesToBase64(new Uint8Array(bits)) };
}

export function hashLooksValid(record) {
  return (
    record &&
    typeof record.salt === 'string' &&
    record.salt.length >= 16 &&
    typeof record.hash === 'string' &&
    record.hash.length >= 32
  );
}

/** Short, human-readable booking reference: SW-8F3A91C2D4. */
export function makeBookingId() {
  const bytes = randomBytes(5);
  const code = Array.from(bytes, byte => byte.toString(16).padStart(2, '0').toUpperCase()).join('');
  return `SW-${code}`;
}

export const makeRecordId = prefix => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ------------------------------------------------------------- bookings --- */

/**
 * Validate one booking record read from storage.
 * @param {unknown} entry
 * @param {{rows:number, cols:number}} layout venue shape, used to bound seats
 * @returns {object|null} a clean record, or null when anything is off
 */
export function normalizeBooking(entry, layout) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  if (typeof entry.id !== 'string' || !BOOKING_ID_PATTERN.test(entry.id)) return null;
  if (typeof entry.screeningId !== 'string') return null;

  const name = cleanName(entry.name);
  if (!name) return null;

  if (!Array.isArray(entry.seats)) return null;
  if (entry.seats.length < 1 || entry.seats.length > MAX_SEATS) return null;

  const maxRow = layout && Number.isInteger(layout.rows) ? layout.rows : 20;
  const maxCol = layout && Number.isInteger(layout.cols) ? layout.cols : 20;
  const seats = [];
  const seen = [];

  for (const seat of entry.seats) {
    if (!Array.isArray(seat) || seat.length !== 2) return null;
    const [row, col] = seat;
    if (!Number.isInteger(row) || !Number.isInteger(col)) return null;
    if (row < 0 || row >= maxRow || col < 0 || col >= maxCol) return null;
    const key = `${row}:${col}`;
    if (seen.includes(key)) return null;
    seen.push(key);
    seats.push([row, col]);
  }

  const createdAt =
    typeof entry.createdAt === 'string' && !Number.isNaN(Date.parse(entry.createdAt))
      ? entry.createdAt
      : new Date(0).toISOString();

  return {
    id: entry.id,
    screeningId: entry.screeningId,
    movieId: typeof entry.movieId === 'string' ? entry.movieId : '',
    name,
    email: isValidEmail(entry.email) ? cleanEmail(entry.email) : '',
    seats,
    price: Number.isFinite(entry.price) && entry.price >= 0 ? Math.round(entry.price) : 25,
    userId: typeof entry.userId === 'string' ? entry.userId : '',
    status: entry.status === 'cancelled' ? 'cancelled' : 'confirmed',
    checkedIn: entry.checkedIn === true,
    createdAt
  };
}
