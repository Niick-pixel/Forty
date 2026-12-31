# Working on Forty

Electron app for Windows, plain JS modules, no framework or bundler. Decisions are in `docs/DECISIONS.md`.

## Liquid glass

The kit is four things in `src/renderer/ui/`: `liquid/glass.js`, `liquid/glass.css`, `liquid/glass-cards.css` and the two pictures in `wallpaper/`. **Don't edit these and don't write another version.** To update, replace them completely. Forty's own settings are in `liquid/use.js` and `liquid/use.css`; other code uses `glassTabs` and `floatGlass` from there.

**Three levels, and every surface is one of them**

| Level | What it's for | How |
|---|---|---|
| 1. Clear glass | What floats over the page | `glassTabs`, `floatGlass(el)` |
| 2. `.lg-card` | What holds content: every card, on every page | the class, nothing else |
| 3. `.lg-inset` | A box inside a card: a dose, a day, a lesson, a number | the class, nothing else |

- Never a card in a card, never `glass()` on a card, never glass inside glass.
- No fill, border, shadow or blur of your own on any of the three. Colour an inset with `--tone`; empty tracks use `--card-track`; lines use `--card-line`.
- Buttons in a card are the accent at 14% with accent text. Only the main action is filled.

**Level 1, only these**
- Tabs in the top bar: `glassTabs`, with the moving lens.
- What a page can do, as one bar: `toolbar(...)` in `ui/board.js`. `pageHead` makes it by itself. Leaving the page clears it.
- Options to pick from: `choices` in `ui/kit.js`, one box with all of them inside. No loose chips.
- One main button per screen: the class `lg-tint`. That is *New* or *Train* in the bar.
- Dialogs, menus and floating panels: `lg-sheet` and `SHEET`. Every dialog goes through `sheet()` in `ui/kit.js`.
- Notices (`ui/notice.js`) and the preview in Settings, Appearance.

**Rules for glass**
- At most six pieces visible at once. Controls on a glass dialog get plain translucent fills.
- Call it when the element is on the page, and `destroy()` when it goes.
- Change only `--lg-fill`: 10 to 30%, up to 65% for dialogs with text.
- No parent with `filter`, `backdrop-filter`, `opacity` below 1, `mask`, `clip-path`, `mix-blend-mode` or a matching `will-change`. The glass can't see through it, so a card can't be its parent either.
- Pages fit the window and don't scroll under the bar. That is on purpose.

**Cards with little in them**
- A card without data gets `short` in its board entry and shows `nothing('One sentence.', oneAction)`. No tall empty box, no lone dash, no chart with one point. Say how many days are missing.
- Never invent numbers to fill a card.
- `nothing(text, action, shape)` can draw a faint outline of what will be there: line, bars, list, meters, ring, radar, heat, lines.

**Pages and cards (since 3.2)**
- Six pages in Life: Home (its id is `today`), Plan, Habits, Body, Meds, Notes. Goals and Focus are `OPTIONAL` in `shared/look.js`: off until switched on in Settings. While one is off nothing may lead there (`pageOn('year')`, `pageOn('focus')` in `state.js`); Search and its address still open it.
- One thing has one place. How you feel is asked in the check-in (`life/checkin.js`), a window over Today, never a card. To-dos are a view of Plan. Habits and doses aren't repeated in the day's list while their card is on the page.
- A board is one page. Cards can lie below another one (`under` in the saved list), and the wheel, the dots or the arrow keys turn them. Give a card the smallest height it still works at (`min`): when there's no room for that, it goes below another card (`under` in its board entry says which it likes). `must` is never stacked (medicine), `stay` only by the user.
- A dose starts with a soft bell; the alarm window follows after `bellMin` minutes. In the engine it's `bell`, then `ringing`. Whoever lists open doses needs both.
- A card with more to say when it's bigger has `sized: { S: [w, h], L: [w, h] }` in `ui/board.js` and draws S, M or L; `group` puts it on the shelf; `href` or `open` is where a click leads.
- Today can have several arrangements (`main/life/boards.js`). Medicine is on every one.
- A to-do's list, weight, length and steps live in `main/life/todos.js`, keyed by `item:id` or `plan:id`. Turn one into the other with `turn`, so they come along.
- Work (`main/work/`, `renderer/work/`, `shared/work.js`) shares `life.db`, the clock and the calendar with Life through `space.extra` in `main.js`, never by import. A job's stage isn't stored: it follows from `work_moves`. A percentage needs 10 applications, or 5 in a group. Only the interviews show in Life.
- Shared data (`core/sync/`): each computer compares its real data with `sync.db` and writes only its own changes to the shared folder. Never put a database in that folder. New tables and settings are shared by themselves: a new table needs a stable key that two computers can't both hand out (no autoincrement), and what belongs to one computer goes in `LOCAL`/`LOCAL_SETTINGS` (`life/shared.js`) or `OF_THIS_PC` (`core/store.js`). Two computers must reach the same result by themselves, or they answer each other forever; `test/sync.test.mjs` checks that with three.
- Mind (called Gym until 4.3; ids, folders and addresses still say `gym`): `shared/daily-five.js`, `shared/paths.js` and `shared/awards.js` work everything out from the rounds; don't store their results. A new game needs its photo: add a move to `scripts/cover-moves.cjs` if random clicks don't show it well, then run `scripts/covers.cjs`. Never remove a game's module: put its id in `shared/retired.js` with the reason. `GAMES` is what the user sees, `BASE` what we ship, `ALL` everything that opens.
- The small window (`main/life/small-window.js`) has its own preload. It can't answer a dose, and that's on purpose.
- `npm run fit:check` finds pages that scroll, content that's cut off, and empty areas over 20%. `WHAT=empty` does the same for a Forty nobody has written in.

**Games (since 6.0)**
- A game draws on the stage: `places(root, ctx)` from `gym/stage/stage.js` gives board, HUD, tools and side; `stage.grid(cols, rows)` sets `--cell`, `stage.own()` lets it scale by itself. What moves goes through `pieces()` in `stage/pieces.js`; sounds are `sound('wood')` and friends in `voice.js`; surfaces are the `m-` classes in `materials.css`.
- The state is always ahead of the picture: no rule may wait for an animation, and with reduced motion everything appears at once.
- Class names are shared with the pages. Give a game its own short prefix; `test/v6-css-names.test.mjs` finds clashes.
- `npm run play:check` also fails when nothing moves in a game.
- Never store a `position` on a `.slab`, and never size a flex child with percent padding: use `calc(var(--cell) * x)`.

**Good to know**
- `ui/pages.js` lets a tall page flow into columns. A card that goes on in the next column gets the class `split`: Chromium draws `backdrop-filter` over the text there, so it has a denser fill and no blur.
- Words straight on the wallpaper get a halo and a stronger colour from `#view` in `shell.css`. More than a line of text belongs in a card.
- `npm run contrast:check` measures every text in real pixels, in all five themes: `PAGES=life/today,gym/stats THEMES=day,night SEED=full`.

**It's done when, in the running app**
1. With the page hidden and `stripes()` on, the stripes visibly curl at every glass edge. Straight or only blurred stripes mean it failed.
2. `glassDoctor()` returns `ok: true` on every page and with each dialog open.
3. A card edge or big number behind the glass bends at the rim.
4. `contrast:check` finds nothing below 4.5 to 1, the keyboard reaches everything, and the tests pass.

After three failed rounds on one element, stop and show the doctor's output, the computed styles and the list of parents. Take test code out again at the end.
