// Bridge between Forty and one of Simon Tatham's puzzles.
//
// URL: host.html?p=<puzzle>&t=<theme>#<params>#<seed>
// The puzzle's own front end reads the hash as a game id, so the same params and seed always
// give the same puzzle. This bridge loads the right puzzle, reports to the parent when it is
// solved (via mg_status(), a one-line export added at build time), and follows the parent's
// pause and "solution locked" messages.
(function () {
  'use strict';
  var PUZZLES = ['solo', 'keen', 'towers', 'unequal', 'pattern', 'loopy', 'lightup', 'bridges', 'net', 'tents',
    'range', 'galaxies', 'magnets', 'signpost', 'dominosa', 'filling', 'palisade', 'undead', 'mines', 'pearl',
    'tracks', 'unruly', 'map', 'mosaic'];
  var q = new URLSearchParams(location.search);
  var name = q.get('p');
  var theme = q.get('t');
  if (['night', 'dusk', 'forest', 'sand', 'day'].indexOf(theme) >= 0) document.documentElement.dataset.theme = theme;
  if (q.get('s')) document.documentElement.classList.add('stage'); // the buttons are around the board, outside this frame
  if (PUZZLES.indexOf(name) < 0) {
    document.getElementById('apology').textContent = 'Unknown puzzle.';
    return;
  }

  var reported = false;
  var revealed = false;
  var solveButton = document.getElementById('solve');
  var cover = document.getElementById('cover');
  var post = function (msg) { if (window.parent !== window) window.parent.postMessage(Object.assign({ source: 'mg-tatham' }, msg), location.origin); };

  // The puzzles answer with a box that stops everything ("nothing to solve yet"). Say it on the page around us instead.
  var showing = 0;
  window.alert = function (text) {
    if (revealed && !reported) { revealed = false; clearTimeout(showing); }
    post({ type: 'says', text: String(text) });
  };

  // Using "Show solution" ends the round as revealed.
  // Some puzzles (e.g. Mines, Undead) don't count a shown solution as solved, so end the round
  // ourselves shortly after the solution appears.
  solveButton.addEventListener('click', function () {
    revealed = true; clearTimeout(showing);
    showing = setTimeout(function () {
      if (!reported) { reported = true; post({ type: 'revealed' }); }
    }, 1200);
  }, true);

  function status() {
    try {
      return typeof Module !== 'undefined' && typeof Module._mg_status === 'function' ? Module._mg_status() : 0;
    } catch (e) {
      return 0;
    }
  }

  // The puzzles know their own list of colours. Greys become ink on our paper, bright ones a calmer shade of the same hue.
  var PAPER = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim(); var INK = [42, 47, 58];
  function rgb(c) { var x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; var v = x.fillStyle; return [1, 3, 5].map(function (i) { return parseInt(v.slice(i, i + 2), 16); }); }
  function repaint() {
    /* global colours */
    if (typeof colours === 'undefined' || !colours.length) return;
    var lands = 0; var paper = rgb(PAPER); var first = rgb(colours[0]); var ground = Math.max.apply(null, first) / 255;
    for (var i = 0; i < colours.length; i++) {
      if (i === 0) { colours[0] = PAPER; continue; }
      var c = rgb(colours[i]); var max = Math.max.apply(null, c); var min = Math.min.apply(null, c); var l = (max + min) / 510;
      if (max - min < 26 || (l > 0.7 && c.every(function (v, k) { return Math.abs(v - first[k]) < 34; }))) { var t = Math.pow(Math.min(1, l / ground), 0.7); var up = l > ground + 0.02 ? 1 : 0; colours[i] = 'rgb(' + paper.map(function (p, k) { return Math.round(up ? Math.min(255, p + 10) : INK[k] + (p - INK[k]) * t); }).join(',') + ')'; continue; }
      var d = max - min; var hue = max === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : max === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; hue = Math.round(hue * 60);
      if (name === 'map' && lands < 4) { colours[i] = ['#8db7d9', '#ecbf6e', '#9cc58b', '#dd8f86'][lands++]; continue; }
      var faint = name === 'loopy' && hue > 40 && hue < 75; // a line you haven't decided about yet
      colours[i] = faint ? '#cfc4a8' : 'oklch(' + (l > 0.72 ? 0.86 : l < 0.3 ? 0.46 : 0.62) + ' ' + (l > 0.72 ? 0.09 : 0.14) + ' ' + ((hue * 0.93 + 25) % 360) + ')';
    }
  }
  var asked = '';
  function fit() {
    if (!ready || typeof Module._resize_puzzle !== 'function') return;
    var bar = document.getElementById('statusbar'); var menu = document.getElementById('gamemenu'); var hh = innerHeight - (bar && bar.textContent ? bar.offsetHeight + 22 : 0) - menu.offsetHeight - 40; var w = innerWidth - 40; var key = w + 'x' + hh; if (key === asked || hh < 80) return; asked = key; var k = window.devicePixelRatio || 1;
    Module._resize_puzzle(Math.floor(w * k), Math.floor(hh * k));
  }
  window.addEventListener('resize', function () { setTimeout(fit, 30); });

  var ready = false;
  setInterval(function () {
    if (!ready && document.getElementById('puzzle').style.display === '') {
      ready = true; repaint(); fit();
      post({ type: 'ready', hasStatus: typeof Module._mg_status === 'function' });
    }
    if (ready) fit(); // the line below the board can appear later
    if (!ready || reported) return;
    var s = status();
    if (s !== 0) {
      reported = true;
      post({ type: s > 0 ? (revealed ? 'revealed' : 'solved') : 'lost' });
    }
  }, 300);

  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.source !== 'mg-host') return;
    if (e.data.type === 'pause') cover.hidden = false;
    if (e.data.type === 'resume') {
      cover.hidden = true;
      var c = document.getElementById('puzzlecanvas');
      if (c) c.focus();
    }
    if (e.data.type === 'do' && ['restart', 'undo', 'redo', 'solve'].indexOf(e.data.what) >= 0) { document.getElementById(e.data.what).click(); document.getElementById('puzzlecanvas').focus(); }
    if (e.data.type === 'lock-solve') {
      solveButton.disabled = Boolean(e.data.locked);
      solveButton.textContent = e.data.locked ? 'Show solution (' + e.data.seconds + 's)' : 'Show solution';
    }
  });

  // Helpers for the build-time preset discovery (scripts/tatham-presets.cjs).
  window.mgPresets = function () {
    return Array.prototype.map.call(document.querySelectorAll('#gametype input[name=preset]'), function (el) {
      return { value: el.value, name: el.parentNode.textContent.trim() };
    });
  };
  window.mgPickPreset = function (value) {
    var el = document.querySelector('#gametype input[name=preset][value="' + value + '"]');
    if (el) el.click();
  };
  window.mgPermalink = function () {
    return decodeURIComponent((document.getElementById('permalink-seed').getAttribute('href') || '').replace(/^#/, ''));
  };

  var s = document.createElement('script');
  s.src = '/assets/tatham/' + name + '.js';
  s.onerror = function () {
    document.getElementById('apology').textContent = 'This puzzle has not been built yet (run the "Build Tatham puzzles" workflow).';
    post({ type: 'missing' });
  };
  document.body.appendChild(s);
})();
