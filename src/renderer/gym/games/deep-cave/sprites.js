// The creatures and things of the cave, 16 by 16 dots each. Rows of 8 are one half: the other half is its mirror.
const HERO = { h: '#7a4526', s: '#f6cfa0', k: '#1a1c26', b: '#3f86d6', w: '#a9d3ff', o: '#7b5230', n: '#5a3a22' };
const ART = {
  hero: ['', '.....hhh', '....hhhh', '....hhss', '....hsks', '....ssss', '.....sss', '...bbbbb', '..bbbbwb', '..sbbbbb', '..s.bbbb', '....oooo', '....bbbb', '....bb..', '...nnn..', ''],
  rat: ['', '', '', '', '', '..........gg....', '.....ggggggGGg..', '...ggggggggggggg', '..ggggggggggkggp', 'p.gggggggggggggg', '.pggggggggggggg.', '..dggggggggggg..', '...dd.....dd....', '...p.p....p.p...', '', ''],
  bat: ['', '', '', 'd.......', 'dd....g.', 'ddd..ggg', 'dddddggg', 'ddddggkg', '.dd.gggg', '.d...gww', '......gg', '.......g', '', '', '', ''],
  goblin: ['', '', '.....ggg', 'g...gggg', 'gg.ggggg', 'dgggggyk', '.dgggggg', '....gdww', '.....ggg', '...lllll', '..glllll', '..g.lLLL', '....llll', '....gg..', '...ddd..', ''],
  ogre: ['', '....gggg', '...ggggg', '...gggyk', '...ggggg', '..wgdddd', '..wggggg', '.ggggggg', 'gggglllL', 'gg.lllll', 'gg.ggggg', 'ddggggGG', '...lllll', '...ggg..', '..dddd..', ''],
  potion: ['', '', '......ww', '......cc', '.......w', '.......w', '......ww', '.....wrr', '....wrrr', '....wRrr', '....wrrr', '.....wrr', '......ww', '', '', ''],
  gold: ['', '', '', '', '', '......yyyy......', '.....yYYyyo.....', '.....oyyyoo.....', '..yyyyooooyyyy..', '.yYYyyo.yYYyyo..', '.oyyyoo.oyyyoo..', '..oooo...oooo...', '', '', '', ''],
  sword: ['', '.............ww.', '............wWw.', '...........wWw..', '..........wWw...', '.........wWw....', '........wWw.....', '.......wWw......', '..y...wWw.......', '..yy.wWw........', '...yyWw.........', '....yy..........', '...nnyy.........', '..nn..yy........', '.yn.............', ''],
  shield: ['', '', '..wwwwww', '..wbbbbw', '..wbbbyy', '..wbbbyy', '..wbyyyy', '..wbbbyy', '...wbbyy', '...wbbbw', '....wbbw', '.....wbb', '......ww', '', '', ''],
  torch: ['', '.......r........', '......ror.......', '......oyo.......', '.....royor......', '.....oyWyo......', '......oyo.......', '.......n........', '.......n........', '.......n........', '.......n........', '.......n........', '.......n........', '', '', ''],
  lamp: ['', '......yy', '.....y..', '.....y..', '....yyyy', '....nnnn', '....nWWW', '....nWoo', '....nWoo', '....nWWW', '....nnnn', '...yyyyy', '...ooooo', '', '', ''],
};
const INK = { p: '#e79a9a', k: '#16131c', w: '#f4f4fa', W: '#ffffff', y: '#ffd24a', Y: '#fff2a8', o: '#c98a1c', n: '#6d4526', r: '#e2405c', R: '#ff9db0', c: '#a97a4a', b: '#4a7fd0' };
/** Two kinds of each creature: the second lives further down. */
const COATS = { rat: [{ g: '#a08c78', G: '#d2bfa8', d: '#6e5d4e' }, { g: '#c25a48', G: '#f0a08c', d: '#7e3228' }], bat: [{ g: '#8a6fd0', d: '#5a4596' }, { g: '#d05a7c', d: '#8c3052' }], goblin: [{ g: '#7cc05a', d: '#4b8338', l: '#8a5a32', L: '#c08a52' }, { g: '#5aa8c0', d: '#33708a', l: '#6a4a7a', L: '#a07ab8' }], ogre: [{ g: '#d98a5a', G: '#f0b088', d: '#9a5532', l: '#5c4a3a', L: '#8a7258' }, { g: '#9aa4b4', G: '#c6cedb', d: '#5f6878', l: '#7a2c3a', L: '#b0485a' }] };
const made = new Map();
/** A picture of 16 by 16. white: all in white, for the moment of a hit. */
export function sprite(name, coat = 0, white = false) {
  const id = `${name}${coat}${white}`; if (made.has(id)) return made.get(id); const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); const ink = { ...INK, ...(name === 'hero' ? HERO : {}), ...(COATS[name]?.[coat] || {}) };
  ART[name].forEach((row, y) => { const full = row.length === 8 ? row + [...row].reverse().join('') : row; [...full].forEach((q, x) => { if (q === '.' || q === ' ') return; g.fillStyle = white ? '#fff' : ink[q] || '#f0f'; g.fillRect(x, y, 1, 1); }); }); made.set(id, c); return c;
}
