import { meta, generate } from './logic.js';
import { start as sudoku } from '../sudoku/index.js';

export { meta };
/** The paper, the notes and the hints are Sudoku's own; only the cages are new. */
export const start = (root, ctx) => sudoku(root, ctx, (rng, d) => { const p = generate(rng, d); return { puzzle: p.givens, solution: p.solution, cages: p.cages, own: p.own, tier: 1 }; });
