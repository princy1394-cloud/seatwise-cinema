/**
 * SeatStore — the array-powered model.
 *
 * The auditorium is a 6 x 8 two-dimensional array of numbers:
 *   0 = available, 1 = selected, 2 = booked
 * Selected indexes live in a separate one-dimensional array, and saved
 * reservations are an array of records whose seats are [row, col] pairs.
 */

import {
  AVAILABLE,
  BOOKED,
  INITIAL_BOOKED,
  LAYOUT,
  MAX_SEATS,
  PRICE,
  SELECTED,
  TOTAL_SEATS,
  cellToIndex,
  indexToCell,
  isValidIndex,
  seatLabel
} from './data.js';

export class SeatStore {
  constructor() {
    this.grid = Array.from({ length: LAYOUT.rows }, () =>
      new Array(LAYOUT.cols).fill(AVAILABLE)
    );
    this.selected = [];
    this.reservations = [];
  }

  /** Replace the reservation array and rebuild the grid from it. */
  setReservations(reservations) {
    this.reservations = Array.isArray(reservations) ? reservations : [];
    this.sync();
  }

  /** Rebuild every cell, then re-apply the current selection. */
  sync() {
    this.grid.forEach(row => row.fill(AVAILABLE));

    const bookedIndexes = [...INITIAL_BOOKED];
    this.reservations.forEach(ticket => {
      ticket.seats.forEach(([row, col]) => {
        bookedIndexes.push(cellToIndex(row, col));
      });
    });

    bookedIndexes.forEach(index => {
      const [row, col] = indexToCell(index);
      this.grid[row][col] = BOOKED;
    });

    // A seat booked elsewhere can never stay selected.
    this.selected = this.selected.filter(index => {
      const [row, col] = indexToCell(index);
      return this.grid[row][col] !== BOOKED;
    });

    this.selected.forEach(index => {
      const [row, col] = indexToCell(index);
      this.grid[row][col] = SELECTED;
    });
  }

  /** Flat view of the 2D grid — 48 numbers. */
  get flat() {
    return this.grid.flat();
  }

  get availableIndexes() {
    const available = [];
    this.grid.forEach((row, rowIndex) => {
      row.forEach((state, colIndex) => {
        if (state !== BOOKED) available.push(cellToIndex(rowIndex, colIndex));
      });
    });
    return available;
  }

  get bookedIndexes() {
    return this.flat
      .map((state, index) => (state === BOOKED ? index : -1))
      .filter(index => index !== -1);
  }

  get availableCount() {
    return this.flat.filter(state => state !== BOOKED).length;
  }

  get bookedCount() {
    return this.flat.filter(state => state === BOOKED).length;
  }

  get firstAvailableIndex() {
    return this.flat.findIndex(state => state !== BOOKED);
  }

  get selectedSorted() {
    return this.selected.slice().sort((a, b) => a - b);
  }

  subtotal() {
    return this.selected.reduce(sum => sum + PRICE, 0);
  }

  isBooked(index) {
    if (!isValidIndex(index)) return false;
    const [row, col] = indexToCell(index);
    return this.grid[row][col] === BOOKED;
  }

  /**
   * Add or remove one seat index.
   * @returns {{ok: boolean, reason?: 'invalid'|'booked'|'limit'}}
   */
  toggle(index) {
    if (!isValidIndex(index)) return { ok: false, reason: 'invalid' };
    if (this.isBooked(index)) return { ok: false, reason: 'booked' };

    if (this.selected.includes(index)) {
      this.selected = this.selected.filter(item => item !== index);
      this.sync();
      return { ok: true };
    }

    if (this.selected.length >= MAX_SEATS) return { ok: false, reason: 'limit' };

    this.selected.push(index);
    this.sync();
    return { ok: true };
  }

  clear() {
    this.selected = [];
    this.sync();
  }

  seatLabels(indexes = this.selectedSorted) {
    return indexes.map(index => {
      const [row, col] = indexToCell(index);
      return seatLabel(row, col);
    });
  }

  /**
   * Find the best run of `size` adjacent available seats.
   * Runs are collected with arrays, scored by distance from the middle
   * of the room, and copied with slice().
   */
  bestBlock(size = 2) {
    if (!Number.isInteger(size) || size < 1 || size > MAX_SEATS) return [];

    const runs = [];
    this.grid.forEach((row, rowIndex) => {
      let run = [];
      const flush = () => {
        if (run.length >= size) runs.push(run.slice());
        run = [];
      };
      row.forEach((state, colIndex) => {
        if (state === AVAILABLE) run.push(cellToIndex(rowIndex, colIndex));
        else flush();
      });
      flush();
    });

    if (!runs.length) return [];

    const middleCol = (LAYOUT.cols - 1) / 2;
    const middleRow = (LAYOUT.rows - 1) / 2;
    const scored = runs
      .map(run => {
        const [startRow, startCol] = indexToCell(run[0]);
        const [, endCol] = indexToCell(run[run.length - 1]);
        const score =
          Math.abs((startCol + endCol) / 2 - middleCol) +
          Math.abs(startRow - middleRow) * 0.6;
        return { run, score };
      })
      .sort((a, b) => a.score - b.score);

    const best = scored[0].run;
    const offset = Math.floor((best.length - size) / 2);
    return best.slice(offset, offset + size);
  }

  /**
   * Pick up to `count` seats automatically. Returns the chosen indexes.
   */
  autoPick(count = 2) {
    let block = this.bestBlock(count);
    if (!block.length && count > 1) block = this.bestBlock(1);
    if (!block.length) return [];
    this.clear();
    block.forEach(index => {
      this.selected.push(index);
    });
    this.sync();
    return block;
  }

  /** Counts for the array inspector. */
  stats() {
    return {
      total: TOTAL_SEATS,
      available: this.availableCount,
      booked: this.bookedCount,
      selected: this.selected.length,
      totalPrice: this.subtotal()
    };
  }
}
