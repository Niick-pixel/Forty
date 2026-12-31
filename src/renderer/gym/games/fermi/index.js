import { meta, makeItems } from './logic.js';
import { FERMI } from '../_data/fermi.js';
import { inputGame } from '../_engine/input.js';

export { meta };
export const game = inputGame({ meta, makeItems: (rng, d) => makeItems(rng, d, FERMI), keys: () => [['7', '8', '9', 'thousand'], ['4', '5', '6', 'million'], ['1', '2', '3', 'billion'], ['.', '0', '⌫']] });
export const start = game.start;
