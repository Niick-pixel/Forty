// Games put away in 4.2, and why. They're out of the list, the mixes, the paths and the daily five. Their rounds,
// ratings, playlists and seed codes keep working, and "Put away" on the Games page still opens each one.
const WHY = { phrase: 'Guessing words and phrases', fast: 'Clicking fast, over in a minute', read: 'Mostly reading and typing', quiz: 'A question list, close to another one' };
const LISTS = {
  phrase: 'rebus riddles situation-puzzles remote-associates guess-article idioms cryptogram hangman synonym-sprint sentence-scramble spot-typo etymology anagram crossword',
  fast: 'reaction-time go-no-go flanker stroop stop-signal dot-compare visual-search rsvp ten-seconds prime-or-not fraction-duel percent-sprint odd-one-out task-switch trail-making rhythm-tap schulte guess-angle',
  read: 'steelman first-principles five-whys pre-mortem thought-experiments no-ai-challenge spot-bias fallacy syllogism knights story-recall shopping-list digit-span yesterday corsi',
  quiz: 'currencies inventors world-languages elements magnitude higher-lower',
};
/** { game id: why } */
export const RETIRED = Object.fromEntries(Object.entries(LISTS).flatMap(([k, ids]) => ids.split(' ').map((id) => [id, WHY[k]])));
