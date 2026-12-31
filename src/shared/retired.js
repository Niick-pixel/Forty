// Games put away in 4.2 and 6.0, and why. They're out of the list, the mixes, the paths and the daily five. Their rounds,
// ratings, playlists and seed codes keep working, and "Put away" on the Games page still opens each one.
const WHY = { phrase: 'Guessing words and phrases', fast: 'Clicking fast, over in a minute', read: 'Mostly reading and typing', quiz: 'A question list, close to another one', twin: 'Very close to a better one', thin: 'Too little to it' };
const LISTS = {
  phrase: 'rebus riddles situation-puzzles remote-associates guess-article idioms cryptogram hangman synonym-sprint sentence-scramble spot-typo etymology anagram crossword',
  fast: 'reaction-time go-no-go flanker stroop stop-signal dot-compare visual-search rsvp ten-seconds prime-or-not fraction-duel percent-sprint odd-one-out task-switch trail-making rhythm-tap schulte guess-angle',
  read: 'steelman first-principles five-whys pre-mortem thought-experiments no-ai-challenge spot-bias fallacy syllogism knights story-recall shopping-list digit-span yesterday corsi',
  quiz: 'currencies inventors world-languages elements magnitude higher-lower',
  twin: 'heyawake yajilin tatham-range tatham-mosaic tatham-filling tatham-palisade tatham-unequal tatham-magnets',
  thin: 'order-scenes magic-squares number-pyramid double-task nim fox-hounds',
};
/**
 * Games that are now one game with several ways to play it. Each way keeps its own id, so its rounds, ratings and records
 * are its own; only the first stands in the list, under the name given here.
 */
export const FAMILIES = {
  sudoku: { name: 'Sudoku', modes: { sudoku: 'Classic', 'killer-sudoku': 'Killer cages', 'tatham-solo': 'Other sizes' } },
  flags: { name: 'World', modes: { flags: 'Flags', capitals: 'Capitals', 'country-shapes': 'Outlines', landmarks: 'Landmarks' } },
  'art-quiz': { name: 'Pictures', modes: { 'art-quiz': 'Art', 'species-quiz': 'Nature', 'apod-quiz': 'Space' } },
  'paper-folding': { name: 'Fold and cut', modes: { 'paper-folding': 'Paper', 'cube-nets': 'Cubes', 'cross-sections': 'Slices' } },
  'block-fit': { name: 'Block fit', modes: { 'block-fit': 'Blocks', pentominoes: 'Pentominoes' } },
  'kims-game': { name: 'Objects on a tray', modes: { 'kims-game': 'One is gone', 'what-changed': 'One has changed' } },
  simon: { name: 'Simon', modes: { simon: 'By eye', 'melody-memory': 'By ear' } },
  'countdown-numbers': { name: 'Countdown numbers', modes: { 'countdown-numbers': 'Reach the target', 'game-24': 'Make 24' } },
};
/** { game id: the id of the game it is a way to play } */
export const PART_OF = Object.fromEntries(Object.entries(FAMILIES).flatMap(([id, f]) => Object.keys(f.modes).map((m) => [m, id])));
/** { game id: why } */
export const RETIRED = {
  ...Object.fromEntries(Object.entries(LISTS).flatMap(([k, ids]) => ids.split(' ').map((id) => [id, WHY[k]]))),
  ...Object.fromEntries(Object.entries(PART_OF).filter(([m, id]) => m !== id).map(([m, id]) => [m, `Now a way to play ${FAMILIES[id].name}`])),
};
