import { meta, makeItems } from './logic.js';
import { inputGame } from '../_engine/input.js';

export { meta };
export const game = inputGame({ meta, makeItems, attempts: 3, keys: (it) => { const n = it.detail.match(/\d+/g).map((x) => ({ n: x })); return [n, ['+', '−', '×', '÷'].map((x) => x), ['(', ')', '⌫']]; } });
export const start = game.start;
