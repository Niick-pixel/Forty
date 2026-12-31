# Decisions made while building 2.0

Small choices, newest phase last. The six big ones are in `V2_PLAN.md`.

## Phase 1: glass and shell

- **Primary buttons are coloured gel, not lenses.** The brief lists them under Lens. A lens is see-through, so the label's contrast would depend on what drifts behind it, and a few buttons would use up the budget of six. They keep the highlight and the squash.
- **The bend is limited so it can't fold.** The starting recipe (scale 70, cubic falloff) folds the image once the bend is larger than half the rim. `lens-map.js` caps it and a test checks every size.
- **Refraction is strongest where nobody reads.** Navigation bends strongly at its rim and dims its middle.
- **Ribbon colours are a little deeper than the first draft.** Page titles and intro lines sit on the bare aurora, and grey text failed AA over the brightest ribbon. The test now covers that too.
- **Muted greys changed slightly** in all four themes, for the same reason.
- **Unbuilt Life pages** show in the menu only in the Preview and when running from source. The released app lists a page once it works.
- **Training reminders in Life** play their sound and show the Windows notification, but nothing appears inside Life. A mandatory check-in still opens Gym, because that is what mandatory means today.
- **Each space's last page** is remembered in the page's local storage. It is a convenience, not data worth backing up. A game in progress reopens as the games list.
- **Glass quality "Auto"** starts at Full and drops a level if the median frame takes over 24 ms twice in a row. Without graphics acceleration it is Off.
- **Mind Gym Preview** starts quiet: no reminders, no start with Windows, no tray icon, no updates.
- **Fonts:** Inter (text, named in the updated brief), Sofia Sans Extra Condensed (figures and titles) and Spline Sans Mono (labels), all under the SIL Open Font License. Icons are Lucide (ISC).
- **The supplied glass kit is still missing.** The updated brief says `glass.js` and `glass.css` are attached, but only the brief arrived. Our own lens stays until they do. The parts that don't depend on the kit are in: suggested blur values, quieter glass when the window loses focus, Inter, open icons, anime.js behind `ui/motion.js`.

## Phase 2: storage

- **Damaged files are kept, never overwritten**, as `name.corrupt-<date>`. The newest good backup takes their place and the app says so in plain words. A single line torn by a crash is cleaned up without a warning.
- **A file that can't be opened** (another program holds it) is left alone, and nothing is saved over it until the next start.
- **Backups:** one a day, 14 kept. Extra copies before a restore, import or database upgrade, 10 kept. The 1.3 files are copied before 2.0 touches anything, and that copy is never deleted.
- **Restore and import apply at the next start**, before anything is open, after a safety copy. So a restore can be undone, and a crash halfway finishes by itself.
- **Doses are written twice**, in `life.db` and in `doses.jsonl`. A restore never removes a dose.
- **Exports leave out saved API keys**: Windows only opens them on the account that saved them. The export isn't encrypted, and the app says so.
- **"Your data" sits in Settings** for now. It also appears on Me in Phase 6, as the brief asks.
- **A newer `life.db` is refused, not opened**, so an older app can't damage it.
- **Quick capture never guesses silently.** An open hour ("at 7"), a date read as day/month, or a made-up default time appears as a question in the preview. Medicine is only ever a draft to confirm. It's tested on 110+ lines, half of them Spanish.

## Phase 3: the medicine alarm

- **State comes only from the event history**, so there is nothing to lose in a crash. Two open states besides ringing: snoozed, and *unconfirmed* (overtaken by a newer dose while the app was off). Neither is an answer.
- **If saving fails, it rings anyway** and the window says so. If `life.db` can't be opened, a copy of the schedules in `alarms.json` keeps the alarm working, and your answers are merged back later.
- **"Every 8 hours" counts real hours.** Set times follow the clock on the wall.
- **After a snooze or a call the alarm starts gently again.** After "Quiet for 2 minutes" it comes back at full strength.
- **If the clock goes back** while it rings, it stays loud. During a snooze, it rings now rather than an hour later.
- **"Logged recently"** means within the gap you typed in, or else within 4 hours or three quarters of the medicine's shortest interval, whichever is less. It only shows the time and asks. It never says what is safe.
- **Changing a medicine starts a new schedule**, so old doses keep their meaning. A dose already taken early isn't asked for again.
- **Stock is counted from the history**, so undo puts a tablet back.
- **The alarm window is plain and solid, not glass.** It has to be readable half asleep and must not depend on effects or animation.
- **Volume and wake helpers are off at first.** The volume is written down before it changes and restored even after a crash. Headphones, or a device that won't say what it is, are never raised.
- **Five minutes before a dose on Windows** the volume is read once, to warn you if the PC is muted. This uses the same small PowerShell script. If it's blocked, nothing else changes.
- **Quitting near a dose doesn't start an update.** It installs at a later quit.
- **An unanswered mandatory check-in now survives midnight** until you train or the new day's first one takes over.

## Phase 4: Today, quick capture, the annoyance dial

- **"Never stop" for a plan, habit or bedtime uses the same alarm as medicine**: one engine, one window. Its events go to their own table, so the medicine history only ever holds medicine. Ticking the thing on Today also stops the alarm.
- **Set to "Never stop" at noon doesn't ring for this morning.** It counts from the moment you choose it.
- **The other levels are Windows notifications plus Mind Gym's sound**, never a note inside Gym. They wait while the alarm is ringing. Quiet hours are the ones in Settings; bedtime reminders ignore them on purpose.
- **Water reminders** start at two glasses behind and come at most every 45 minutes.
- **"This one only"**: moving keeps it part of the series. Changing its title or level makes that day a plan of its own.
- **Something sent to today and not done goes back to The List at midnight**, counted as put off. After three times the app asks what you really want.
- **"Plan tomorrow" suggests skipping repeating plans** rather than moving them, because tomorrow already has its own.
- **Habit runs**: a day that isn't over yet never breaks a run.
- **Quick capture is solid, not glass**: a see-through window over the desktop can't blur what's behind it in a way that works on every Windows version. Unsure lines need Enter twice.
- **If another program owns the shortcut** the app says so and keeps the one that worked.
- **The microphone button explains `Win+H`.** I left out the Whisper download: Windows already does this for free, in both languages.

## Phase 5: Week and Year

- **Seven days, Monday first.** Plans without a time sit above the day; doses are thin lines you can't drag, because a medicine time shouldn't move by accident.
- **Moving a repeating plan to another day** asks which ones, like every other change.
- **"Doses on time"** means answered as taken within 30 minutes. Skipped, open and late ones count against it; as-needed medicine isn't counted.
- **The heatmap doesn't count medicine**: taking it isn't a score.
- **"Copy for Claude" is built by a function that only takes the wheel, the word and the goals.** Medicine and mood can't slip in, because they are never passed to it. A test checks this.
- **The next year** is offered in December. Your open goals come along only if you say so.

## Phase 6: Maps, Notes, Me

- **One map a year.** Ideas are bubbles; opening one shows its own mind map. It's one tree underneath, so an export has everything.
- **Undo in a map is a copy of the map**, up to 100 steps, and lasts until you close the app. What an idea became (a task, habit or goal) is not undone from the map.
- **Tab means "one deeper" on the map**, so Shift+Tab is how you leave it. The page says so.
- **Tags are what you write as `#word`** in a note. There's no separate field to keep in step.
- **An empty note isn't kept**, and neither is a daily note you opened and didn't write in.
- **Markdown never becomes HTML.** It's read into data and drawn as elements, and links only open if they start with `https://`.
- **Patterns** need 21 days where both things were noted and a clear link (a rank correlation with a strict limit, because six pairs are checked at once). Random numbers trigger it less than 3 % of the time per pair; a test checks that. Medicine is left out completely.
- **Backup, restore and export moved to Me.** Settings has a link. Me still opens when the Life database doesn't, because that's when you need it.
- **Search in Life includes medicine names**, so they can also appear when you search both spaces with `Ctrl+Shift+K`.

## Phase 7: Gym and phone backup

- **The big button starts at once.** It skips the Daily Mix overview, because you already said start. The overview is still at `#/mix`.
- **One note at most on Train.** 1.x could stack three banners. Now: update ready, else what's new, else "keeps running".
- **"More ways to play" moved off Games** into Train. The seed box is folded away at the bottom of Games.
- **Mood is a hand-made list** (`src/shared/browse.js`), since no data says what feels calm. A test makes sure every game has one. Length uses the Daily Mix's own estimate.
- **Covers are drawn from the game's name**, so they never change and need no files.
- **"Continue where you left off" reopens the page**, with a new round. Games can't save a half-played board, and that would mean changing game logic.
- **Today's puzzles come from the bundled Lichess set**, seeded by the date, so they work offline. Lichess's own daily puzzle is a link when there's a connection.
- **The question about check-ins changes nothing until you answer.** Three stay three.
- **Phone: messages go out 5, 10, 15 and 20 minutes after the dose, not at it.** If you're at the PC you have answered by then, and the phone stays quiet.
- **Phone: no "Taken" button.** ntfy has action buttons, but the answer would have to come back through the same public server, and a tap with the PC off would be lost. A dose must never look answered when it isn't. You answer on the PC.
- **Phone: snoozing moves the messages, "Quiet for 2 minutes" doesn't.**
- **Phone: only medicine.** "Never stop" plans and habits don't go to the phone.
- **Phone: plain `http` only inside your own network.** Everywhere else it has to be `https`.
- **iPhone:** the setup says what ntfy's own pages say, that some people miss messages. It isn't tested on a real phone, neither is Android.
- **The checks now quit the way you do.** `app.exit()` left Electron hanging on Windows and failed two runs. The app itself never calls it.

## Phase 8: polish and release

- **The tour shows to everyone once**, new or upgraded. It names what it found in the old data instead of only promising it's safe. Skipping counts as done; closing the app halfway doesn't.
- **The tour replaces the "What's new" note** for this version. The full list is in Settings.
- **Accessibility is checked by axe-core** (WCAG 2.2 A and AA) on every page and in all four themes: `npm run a11y:check`. It can't judge contrast over a moving background, so `glass.test.mjs` still does that by calculation.
- **Windows contrast themes** use the theme's own colours for everything. The first version hid the name of the chosen space; the check now covers that.
- **Speed is measured by `npm run perf:check`.** In a container without a graphics card: Today after about 1.4 s, and about 0.2 % of the computer in the tray. Frame rate on a real graphics card is in `WINDOWS_CHECKLIST.md`.
- **What only you can test** is in `WINDOWS_CHECKLIST.md`, with exact steps.

## 2.1: the name Forty

- **Only what you see changed.** The app ID, package name, `%APPDATA%/Mind Gym`, the program file `Mind Gym.exe`, the wake task and the `app://mind-gym` address keep the old name. Autostart and pinned buttons point at the file; if it were renamed, Forty might not start after a restart and the alarm would stay silent.
- **The icon is a ring, 40 % lit**, drawn by `scripts/make-icons.js`. In the tray it is white and thicker.
- **One short note tells you about the new name**, once, on the first start.
- **Exports from Mind Gym still import.**

## 2.2: clear glass and a page of your own

- **Why the first glass looked weak:** a dark layer over the lens, a fade under the bar, a shallow bend, and a smooth background with nothing in it to bend. Now the layers are as thin as readable text allows, the rim bends twice as far, and fine rings run through the background.
- **"Clear glass" has a limit per theme.** `glass.test.mjs` proves text passes WCAG AA over the lightest and darkest background even at 100. Secondary text in the dark themes became a little brighter for this.
- **Forty opens on Home, not Today.** Old links to `#/` go there. Notes and reminders still open the page they're about.
- **Medicine can be hidden on Home, never on Today**, and Home, Today, Meds and Train always stay in the bar. The alarm doesn't use any of these pages.
- **Any accent colour works**, because it's shifted until text on it is readable.
- **The score needs five days and three parts**, and shows its sums. It uses the last 28 days. Medicine isn't in it: a dose isn't a performance.
- **"What affects what" compares averages in fixed groups** and needs five days at both ends. It never says "causes".
- **A focus session under a minute isn't saved** unless you finish it. It pauses when the PC sleeps or Forty closes, so the time is never invented.
- **A goal's progress is only what you ticked.** There's no field for a percentage.
- **Settings is a page, not a dialog**, so the back button, links to a section and small windows all work. *Done* goes back to where you were.
- **In a narrow window cards take half or the full width.** Your widths come back when it's wide again.
- **Tests changed on purpose:** `routes.test.mjs` (the start page is Home), `life-data.test.mjs` (tiles have a width and height instead of S, M and L), and the in-app checks for the same reasons.

## 2.3: a morning check-in and no scrolling

- **What may still scroll, inside its own box:** text you read or write, lists you search in, the hours of the week, and lists inside a card. Shrinking them until they fit would make them unreadable. `scripts/fit-check.cjs` holds the exact list, and opens every page and game at 1920×1040 and 1366×728.
- **What doesn't fit gets a next page, never smaller text.** Only games and training pages are scaled, and never below 60 %.
- **In windows smaller than 1366×728** a card's content can still scroll a little.
- **The check-in opens in Life, between 04:00 and 17:00, once a day.** It never pulls you out of Gym, a dialog or another page. Skipping counts as done.
- **It never plans in the past or over something else.** When a part of the day is full, the thing gets no time, and it says so.
- **Doses are shown there as a reminder only.** The alarm doesn't know the check-in exists.
- **Doing it twice doesn't plan anything twice.**
- **Checks changed on purpose:** the Life check and the smoke check look only at cards on the current page, find favourites in a tab, and resize a card on the first page.

## 2.4: 83 new games

- **Puzzles are made, not stored.** Each one is generated from its seed and solved by the app before you see it. Where a puzzle promises one solution, the solver has looked for a second.
- **FreeCell and Klondike deals are played to the end by a solver first**, so a lost game is never the deal's fault. Low FreeCell levels use fewer cards.
- **The computer plays by your rules.** In Battleship it only uses what it has seen. In Go and Hex it thinks by playing the position to the end many times, in small steps so the page never freezes.
- **Fox and Hounds is solved:** the hounds, your side, can always win. A test plays through every position to prove it.
- **How sure are you? can't be tricked.** The scoring gives the highest average when you say what you believe.
- **The writing exercises aren't graded.** You go through a checklist yourself. A machine can't judge them honestly offline.
- **Star patterns** come from d3-celestial (BSD 3-Clause), rebuilt with `scripts/build-stars.mjs`.
- **`npm run play:check`** plays every game with random clicks and keys, pauses it, plays on to the end and looks for errors.
- **Tests changed on purpose:** the number of games (93 to 176) in `gym-browse.test.mjs` and the Life check, which also allows more hits for one filter. The scroll check now also fails when a game can't start.

## 2.5: Liquid glass, version 2

- **The supplied kit replaces our own lens.** `glass.js` and `glass.css` in `src/renderer/ui/liquid/` are unchanged copies. `use.js` and `use.css` next to them hold Forty's sizes, colours and quality levels. `ui/glass/lens.js`, `lens-map.js` and `press.js` are gone, with their tests.
- **Why it looked like frosted plastic:** a dark layer over the lens, borders and shadows of our own, glass inside the bar's glass, and frost on the Today card. The rings behind the page were the only thing to bend.
- **Pages still don't scroll under the bar.** The kit's notes ask for it, but Forty's own rule is that nothing scrolls. What bends in the bar is the backdrop and the rings.
- **The date card on Today is a card now,** not glass.
- **Dialogs take the theme's tone directly.** The kit's `adapt()` can't be taken back, so every dialog ever opened would have stayed in memory.

## 2.6: Card glass everywhere

- **Three levels:** clear glass floats, `.lg-card` holds content, `.lg-inset` is a box inside a card. This replaces 2.5's "cards are almost solid". The rules are in `CLAUDE.md`.
- **Two kit pictures replace the drawn aurora.** They have big shapes of colour, which is what glass needs behind it. Gym has the same picture mirrored, so the two spaces still feel different.
- **A shade at the top of the wallpaper** keeps the bar and titles readable where a bright wave runs behind them. The picture itself is unchanged.
- **Cards split over two columns have no blur.** Chromium paints the blur over the text of a split box.
- **Empty cards are short** and say what's missing. Charts wait for enough days. The numbers and how they're worked out didn't change.
- **The page count was wrong** when the last page was half full or the window narrow: the end of the Chess lessons and parts of Settings couldn't be reached. `ui/pages.js` now counts a half page as a page.

## 2.7: Life, joined up

- **Week and Calendar became Plan, Maps moved into Notes.** Old links are rewritten in `shared/routes.js` and a saved tab order in `shared/look.js`. A joined tab stays in the bar if either of the two was there.
- **Home leaves out today's plan by default,** because Today shows it. The card can still be added, and a Home you arranged yourself keeps it.
- **The calendar is read-only and comes by link (ICS), not by signing in.** Signing in needs a registered app and a server or a client secret in a public repository. The link works like a password, so it's kept in the encrypted store, never shown again, never logged and never exported. Guests and descriptions aren't kept.
- **It asks at most once an hour,** and ten minutes after a failure. If it fails, the last known events stay and the reason is shown.
- **How long things take** comes from finished focus sessions only. Before there are five, your own estimates count. A plan without a length is reported as such, never guessed.
- **A smaller habit counts as done.** It keeps the run, and the habit's page shows how often it was the smaller one.
- **What changed compares 7 days with the 28 before,** and speaks only with enough days on both sides and a difference you'd notice.
- **A project's map has its own table** instead of a column in `maps`, so exports from older versions still import.
- **Tests changed on purpose:** tab names in `life-paths.test.mjs`, the message about links in `life-notes.test.mjs`, and tab names and the cards on Home in the Life, smoke, fit and accessibility checks. Part 6 of the Life check is new.

## 2.7.1: the right day

- **A plan is still on one day.** "Dec 20 to dec 24" saves the first day and says so, instead of pretending.
- **An hour said without am, pm or "at"** ("fri 7") is filled in and asked about, never taken silently.
- **Undo in a message has a number.** If that plan changed since, it refuses and says so, because putting back an old copy would lose the newer change. Ctrl+Z still goes back step by step.
- **An answered "Never stop" alarm isn't an undo step,** and undoing something older keeps the answer.
- **Goals are copied to the new year, never moved.** Months with something open become January, February and so on. Steps don't take their plans along.

## 2.8: Your 2027

- **The season is 15 December to 31 January.** Outside it there's no card and no page, because a year isn't set up in June.
- **Goals are copies, projects move.** A project has one goal and keeps going, so it follows the goal to the new year. Its history stays with it.
- **Everything is saved in one go, at the end.** Until then it's a draft in the window's own storage. Undo restores the year, its goals, steps, projects, plans and map bubbles; the life wheel stays, because where you stand today is a fact about today.
- **The wheel saves only if you moved it.** A wheel full of fives nobody chose would be invented data.
- The check runs in any month by telling the setup which year it is.

## 2.9: Today on one screen

- **An existing Today is never rearranged.** `todayStart` remembers whether someone had one before 2.9 (`own`) or started with everything (`all`). The offer keeps the old arrangement next to the new one, so *Put mine back* is exact.
- **Tiles follow their own size, not the window's** (container queries on each tile's body). The same tile works at any size someone drags it to.
- **A dose is measured, not guessed.** The width the doses need decides whether medicine stays beside the date or takes the full width first. A medicine name can be long.
- **% done counts habits that are due.** "Three times a week" isn't due on a particular day, so it counts when it's done. Medicine stays out: it isn't an achievement.
- **Numbers roll for 180 ms, medicine never does.**
- Two old rules changed on purpose: seven tiles at first is now fourteen, and the date and medicine no longer always span the page.

## 2.10: a week you type into

- **Saved first, then the flight.** The plan is in the database before anything moves. With reduced motion it's simply there.
- **The panel next to a plan isn't a dialog**, so it's the one exception to "every dialog via `sheet()`". The week stays usable behind it. It's solid, because glass never lies on glass. Clicking elsewhere keeps what you changed (with Undo); Escape doesn't.
- **A typed plan without a day is for today.** The message says so.
- **Examples fill the line, they save nothing.**

## 2.11: days off, a forgotten day, the tray

- **A day off is for every habit**, not one by one. When you're ill, you're ill.
- **It holds the run, it doesn't lengthen it.** For "three times a week", a week with a day off neither counts nor breaks anything, unless you did all three.
- **A habit alarm that already rang keeps ringing** when you declare the day off afterwards. It ends when you answer it. Later ones that day don't ring. Medicine isn't touched at all.
- **Doses can't be filled in here.** They have their own history in Meds, with the time you took them.
- **Today asks about yesterday only if** nothing at all was noted and you noted something in the two weeks before. One *It's fine* and it's quiet.
- **No doses in the tray.** An answer to a medicine needs its name and time in front of you.
- **Migration 005** adds one table, `days_off`. A full copy of the data is made first, as always.

## 3.0: easier to use

- **The answer to a reminder travels in the notification's own id**, and every press goes through one place (`Notification.handleActivation`). That's why it still works after a restart. The id holds the reminder's kind and a hash of its key, never a title. Windows allows 64 characters, and a longer id means no notification at all. If a notification with buttons can't be made, a plain one is shown.
- **`Notification.isSupported()` at start isn't idle.** Electron registers with Windows only once something asks for its notifications. Without it, a press that starts Forty waits two minutes and is lost (found on a real Windows machine in the build checks).
- **An old button changes nothing.** The reminder has to exist right now, or Forty says it's over. Yesterday's *Drank one* isn't today's glass.
- **A fixed activator id** in `identity.js`, one for Forty and one for the Preview. Windows uses it to find the app; changing it would break the buttons on notifications already shown.
- **No buttons for medicine**, for the same reason as in the tray.
- **Four pages:** the old bar is kept in `barBefore`, so *Put them all back* is exact. Meds can leave the bar because More always has it, Today shows the doses, and the alarm doesn't depend on any page.
- **"Let go" isn't "delete".** `leftFrom` only says from which day on open plans are brought up. The plans themselves aren't touched.
- **A plan with an alarm whose hour has passed comes along without its time.** Otherwise it would ring the moment you choose it.
- **Days away are counted from what you noted**, not from whether the app was running: Forty starts with Windows and is always on.
- Rules changed on purpose: Home and Meds can now leave the bar, and the first page is Today.

## 3.1: a simpler Forty

- **Hidden, not removed.** The five pages are the default. Every other page keeps its code, its data and its address, so search and old links still open it. The old bar is in `barBefore` again, and *Put my old bar back* is exact.
- **The old Today is the page Cards** (`life/cards.js`). Reading, Days since, One line a day and the Top 3 live there. Top 3 entries that exist still show in the new list.
- **`choices` is the one way to offer options**: one rectangle with everything in it, for one answer or several. `segmented` stays for switching a view.
- **What you pick in the morning has no hour.** It's a list, not a timetable.
- **"This week" is a list item sent to Sunday.** If Sunday passes, it's back in Someday. On a Sunday it means next week.
- **"Every day" makes a habit, "every week" a repeating plan.** Habits have runs, and plans have a day. You don't have to know the difference.
- **How well you slept is its own number** (`sleep_q`, 1 to 3) next to the hours, which stay as they are. Migration 006 copies the table once to allow it. A full copy of the data is made first, as always.
- **Three reminders are on by default**: 08:00, 13:00 and 21:00. The first two are a nudge, once each. They say nothing on a day with nothing open.
- **A dose more than an hour early still asks first**, also from the checklist. A tick by accident must not silence an alarm.
- Rules changed on purpose: Life has no *More*, *Plan tomorrow* is the evening check and no longer asks for a Top 3, and *Me* is Progress.

## 3.2: everything back

- **3.1 cut too deep, so its choices are undone where they removed something.** Kept from it: icons only, `choices`, the checklist, the evening check, three reminders. `docs/V4_PLAN.md` is the plan for 3.2 to 4.0.
- **The bar is asked about, not decided.** `barAsk` shows three bars in a box that isn't a dialog, so you can look at your pages with each. `barBefore` holds what you had, also from 2.6 on. The question is only for people who used Forty before.
- **Projects moved into Goals, the map into Notes, Cards into Today, Progress into Body.** Their addresses still open. `NOW` and `HOST` in `shared/look.js` say where an old name went.
- **`bestPages` lays out cards**: as few pages as possible, then the way whose emptiest page is fullest, then cards grow into what's left. While you arrange, a card is as big as you make it. `min` is how low a card may get.
- **An empty card shows its shape in outline** (`nothing(text, action, shape)`), never made-up numbers. `scripts/fit-check.cjs` fails when more than a fifth of a page is bare, or a large empty card has no outline. `WHAT=empty` checks a Forty nobody has written in.
- **Today shows one question at a time** in the checklist, with *more like this* for the rest. Reminders for things that are on the page anyway aren't repeated.
- **`Ctrl+1` and `Ctrl+2` changed meaning**: they open pages now, and `Ctrl+Tab` switches the space.
- Tests changed on purpose: the bar after an update (ten instead of five pages), Today's cards (16), the arrangement offer (only for people who arranged Today), the name of The List in search (To-do), and the narrowest card (4 of 20).

## 3.3: your day as a line

- **The line is words, not only a line.** `shared/day-line.js` says what runs, what's next or how long you're free, and nothing when the next thing is hours away. Overlaps are told on one of the two plans, never on an event from your calendar, and only with a time that's really free.
- **Folding never touches medicine**, and waits a minute after a tick, so nothing jumps away under the pointer.
- **A routine is one thing on the day, not five.** Its run lives in the database, so a restart in the middle loses nothing. The usual length is the median of the last runs; a plain tick has no length and doesn't count.
- **Arrangements live next to yours, not instead of it.** `today` stays the arrangement for every day, `todayBoards` holds the others. A pick by hand is for one day. Medicine is on every one of them.
- **Bigger cards show more** through `sized` in `ui/board.js`: a card is drawn again when it passes a size, never squeezed.
- **Pictures are in `life.db`**, made smaller first, so a backup or an export is still one thing.
- **"Your best week" needs six weeks** with five noted days each. Below that Home says what changed instead, or nothing.
- **Two lines, each on its own scale**, and the chart says so. They're there to look at, and never say that one causes the other.
- `npm run life:check` runs its thirteen parts in three waves: all at once was too much for the build machine.

## 3.4: Body, habits and medicine

- **A drink is a row with a time and an amount**, and the day's glasses are their sum, in tenths. Taking one back takes exactly that one back.
- **Sleep times and sleep hours are two things.** The clock writes both. Setting the hours by hand forgets the times, so they never contradict each other. The night belongs to the day you woke up on.
- **The week's goal for moving is five times the day's.** Two rest days are part of it.
- **Words for a day are compared, not explained.** *Good days often had* needs 20 days with a mood and a word, and only names what's clearly more common on days with a 4 or 5.
- **A number of your own is never the thing explained**, only one of the things that go together with mood, energy or sleep. Medicine is part of none of this.
- **A limit counts once you've noted something.** An empty day isn't a success, so there's a *None* button.
- **Archived counters and habits keep every day.** Removing a book gives back its pages with Undo.
- **"Lasts until" counts the real doses ahead**, not an average, and says nothing for medicine without a number or without set times.
- **The sheet for the doctor is only what you answered**: on time, over an hour late, skipped, no answer. No percentage, no verdict. It's made in the window and printed or saved from there.
- **A visit is a plan** with a place and notes, so the week, reminders and Undo work as for any plan.
- Tests changed on purpose: the shelf has 21 cards, and Water on Home opens its own page.

## 3.5: from someday to an hour

- **Lists, weight, length and steps sit next to a to-do, not in it.** They follow when a to-do gets a day or loses it, so nothing is lost on the way.
- **"Plan it for me" is arithmetic, not AI**: weight first, then what was put off, then the long ones, and half of every day stays free. It shows its plan and waits.
- **Shift chooses, so Shift+drag doesn't draw a box.** Every move of several is one Undo.
- **The focus room is a layer over its page.** Esc leaves the room, never the session. A break begins by itself, the next round waits for you. Breaks aren't counted as focus.
- **Sounds are made from noise in the window**, so there are no files. They stop when the session pauses and whenever a medicine waits for an answer.
- **The pace of a goal needs two entries and two weeks.** Before that there's no line, because it would be a guess.
- **Pictures in notes are written as `![name](pic:id)`** and only ever read from your own data. A picture from the web is never loaded.
- **Deleting a note leaves its pictures in the data**, so Undo and other notes that use them keep working.
- Tests changed on purpose: a running session opens the focus room, so the check for the Now panel leaves the room first.

## 4.0: Gym, and the finish

- **The date alone decides the daily five**: games, level and puzzles. Nothing is fetched, so it's the same offline. A new version with new games can change what a date means; days you've played keep their result.
- **A medal compares you with yourself**: your last 20 rounds of that game, or of that skill until there are three. Without either, 60 % counts as good.
- **Paths and milestones aren't stored.** They're worked out from your rounds, so they can't be lost, and years of old rounds count from the first day.
- **Milestones are only in Gym.** No points, levels or awards in Life.
- **Chess lessons need a review.** Games weren't kept before 4.0, so the first lesson comes with the next game you review. At most four positions a game and sixty in all; solved ones leave first.
- **The small window is a page of its own with seven things it may do.** Answering a dose isn't one of them: that needs its name and its time in front of you, so a click opens Meds.
- **It never takes the keyboard** when it opens, and it's made again each time instead of being hidden, so switched off it costs nothing.
- **The light of the day lies over the picture behind the page, never over the page**, at most 16 %. With a plain background there's nothing to light.
- **The story counts minutes of moving, not kilometres.** Forty never knew distances, and it doesn't guess them. A page with nothing behind it is left out.

## 4.1: Life with fewer tabs

- **Home and Today were two pages with the same cards.** Today stayed, because it's the one you act on. Home's charts are its second page. Old links to Home and the start page setting lead to Today.
- **How you feel is asked in one place**, the check-in. It had been a card on Today, a card on Body, a page in the morning and a dialog on Home. Every tap is still saved at once, so closing the window loses nothing.
- **The check-in opens over Today only**, once a day, never in Gym, never over another window, and never for someone who is just back after days away.
- **To-do is a view of Plan**, and the to-dos beside the week can be ticked there. Habits left the to-do page: they have their own.
- **Goals and Focus are off, not gone.** A goal is worth a page only if you look at it, and a timer only if you start it. Nothing is deleted. The switch in Settings brings back the page, its cards, its reminders of the new year and the colours in Plan.
- **An arranged Today is replaced once**, because the joined page is a different one. The old arrangement is kept, and *Put mine back* restores it.
- **The list doesn't repeat habits and doses** while they have a card on the page. Take the habits card away and they're in the list again. Medicine always has its card.
- Tests changed on purpose: the start page and moved links in `routes.test.mjs`; six pages, in `life-back.test.mjs` and `life-paths.test.mjs`; twelve cards and the one-time change of Today, in `life-data.test.mjs`; where *Start* on the morning reminder leads, in `life-simple.test.mjs`; and the page lists and steps of the in-app checks.

## 4.2: Games worth your time

- **53 games are put away, not deleted.** Their code, rounds, ratings, playlists and seed codes stay, and one click brings any of them back. The reason stands in `shared/retired.js` and on the card: guessing words and phrases, clicking fast for under a minute, mostly reading and typing, or too close to another one.
- **At least five games for each skill stay**, because the mix, the paths and the daily five need a choice.
- **The daily five uses the list as shipped**, not your own choice, or it wouldn't be the same five for everyone. A five begun before the update goes on with the old list.
- **A path level you finished stays finished**, also when its games were put away.
- **A small picture is a photo of the game**, taken by a script that plays it. A drawing could promise something else than what opens. Three games that need the internet and the full chess game keep their drawings.
- **The new games last two minutes or more**, can be paused, and stop fairly: ending early gives a result for what you did, never a full one.
- **Every new game is dealt from its seed**, and what can be proved is tested: mahjong deals clear, keys can be reached, trips can be made.
- Tests changed on purpose: the number of games (176 to 137) in `gym-browse.test.mjs` and the Life check; a photo or a drawing, in `v4.test.mjs`; two old web games lead to other games, in `online.test.js`; Set instead of Stroop, in `phase5-mix.test.mjs`; every game that opens has valid details, in `phase3.test.mjs`. The play check waits longer before it gives up.

## 4.3: One page, cards in stacks

- **A stack is one place on the page with several cards.** Only the one in front is drawn on the glass, so a stack costs nothing extra.
- **What doesn't fit goes below by itself**, for this window size only. Nothing is saved until you change something under Customize, so a small window doesn't rearrange the big one.
- **Medicine can't be stacked**, by you or by Forty: the main process takes it out again if a layout says otherwise. *Your day* is only stacked if you do it.
- **An inner list keeps the wheel until its end**, and one push of the wheel turns one card.
- **The bell is part of the engine, not a separate reminder.** `rang` is saved before the first sound, as always. For the minutes after it the dose is in `bell` instead of `ringing`; then the stages start from zero. Killed or asleep in between, the alarm still comes on time, because the time is worked out from `rang`.
- **A dose that comes due while the alarm window is open joins it.** A bell under a ringing alarm would be missed.
- **The notification names the medicine**, because its *I took it* button would be a guess without it. What Windows stores as its id is a hash.
- **After a snooze there's no second bell.** Plans you asked to ring like an alarm still ring at once.
- **The pushes to your phone keep their times**, 5 to 20 minutes after the dose: the first one now comes together with the alarm.
- **Mind is only a name.** Addresses (`#/gym/…`), folders, files and settings keep theirs, so old links, backups and exports still work.
- Tests changed on purpose: the channels of the alarm window, in `v2-alarm-app.test.js` (it also hears about the bell); the alarm check, which hears the bell first; the service tests turn the bell off, and new ones test it; in the Life check, cards are found in stacks instead of on a second page.

## 5.0: Work

- **Work is a third space, not a part of Life.** Its tables are in `life.db`, so backups, export and restore hold them without anything new. The code is apart, and `boundaries.test.js` keeps it so.
- **A stage follows from the steps.** Every move is a row with its day. Going back takes the later steps out of the count, and an answer after *No answer* takes that away. Undo deletes a row.
- **Links are read once, when you ask.** No cookies, https only, never an address on your own network, and only text comes back. A site that refuses is named, and nothing tries to get around it.
- **The advert is stored as text**, because adverts are taken down.
- **Small numbers are shown as numbers.** One answer from two applications is not 50 %.
- **Forty never closes an application by itself.** After 30 quiet days it suggests it.
- **One reminder a day for all applications together**, on weekdays, and each one only once. Interviews have their own.
- **CSV cells that Excel would run as a formula get an apostrophe** on the way out, and lose it on the way in.
- Tests changed on purpose: `boundaries.test.js` and `routes.test.mjs` know the third space.

## 5.1: the same data on several computers

- **The databases stay out of the cloud folder.** OneDrive copying a SQLite file that's in use damages it. The folder only holds small finished files that never change once they have their name, and each computer writes only its own.
- **Changes are found by comparing**, not by hooks in the code: every round compares the real data with what's known (`sync.db`). So a restore, an import or an older version of the code can't slip past it.
- **The newest change wins, a row at a time**, with a clock that never runs behind what it has heard. What lost without knowing is kept, on every computer.
- **Some things aren't "newest wins".** Training minutes are kept per computer and added; the best score, the rating with more games behind it and lesson stars take the higher one; dose events and drinks come together.
- **The first time, the folder comes before what only this computer thought**, and what's only here is added. It doesn't start before everything in the folder has arrived.
- **More than 50 entries and more than a fifth gone at once is a question**, not a deletion.
- **A drink's number comes from the moment**, not from 1, 2, 3, which two computers would both use (migration 011).
- **The files aren't encrypted.** A password would have to be typed on each computer and couldn't be recovered. The page says so before you start.

## 6.0: glass that bends something, and games with a stage

- **The wallpaper moves only while you use Forty.** After a short quiet time, in the tray, on battery or with *Reduce motion* it stands still, because a clock that nobody looks at shouldn't cost anything. That's also why the default isn't *Always*.
- **The welcome never comes before a medicine alarm**, never on the day of the first tour, and only once per day, whichever computer clock says so. It's a layer over Home that is already loaded, so it doesn't make starting slower.
- **Hours of sleep aren't asked.** The question is how rested you are, in three taps, and it can be off. Old nights stay in the database and in the lines over time.
- **Today became Home**, but its address, id and saved arrangements are still called `today`, so nothing you arranged is lost. Pages whose cards changed got a new board id and start from the new arrangement.
- **One stage for all games.** Before, each game had its own buttons, its own size and its own idea of a result. Now a game says how many cells it needs and the stage does the rest.
- **Pieces have names.** The board compares where everything was with where it is, and shows exactly that. So a move, an undo and a hint all animate without the game knowing how.
- **Nearly equal games are one game with several ways to play.** Each way keeps its own id, so ratings, records, playlists and seed codes go on.
- **Sounds are made by the app**, from noise and tones, not played from files: nothing to license or download, and they vary a little each time.
- **Small objects in four memory games stay Windows' emoji.** A hundred drawings of our own would look less like one family than these do.
- **The Lost Page only contains stories we wrote**, from facts that can be checked.
- Tests changed on purpose: the counts of games and families, the names of pages (Today is Home), the check-in without hours of sleep, routes of the review cards, the size at which boards are measured. The upgrade check now allows the new version to say more about a card than the old one, but every old value must be the same.

## 6.1: Focus Point inside Forty

- **A button, not a section.** Breaks run by themselves; you open them to change something. So there's one round button with a ring that shows the time, and one panel. The break screens are windows of their own with a preload of their own.
- **The medicine alarm is above everything here.** A break is interrupted, never hidden behind the alarm: its windows are destroyed without a fade and the keyboard hook is released first. `test/rest-service.test.js` and `npm run rest:medicine` hold this.
- **While Focus Point is open, Forty's breaks stand still.** Two apps that both cover the screen would be worse than none. It's recognised by the lock file Chromium keeps in its data folder; nothing of it is started, stopped or changed.
- **Per computer, not shared.** Two PCs have different monitors, desks and hours. Everything is in `rest.json`, so backups and the export have it.
- **koffi is a new dependency** (MIT): Windows only tells native callers whether a fullscreen app is in front, and only a keyboard hook can hold back Alt+Tab. Without it both simply do nothing.
- **Esc for five seconds always ends a break**, not only a strict one.

## 6.2: one shape, and nothing cut off

- **"Breather" is a name, not a new section.** It's still the round cup and one panel.
- **A pill for what you press, a corner for what you read.** Three sizes of corner: a full pill, a card, a box in a card. `ui/shape.css` comes last and is the one place for it. Things that are cards (with a picture, or several lines) keep the corner of a box, because a tall pill is an egg.
- **No blur on anything that moves.** A blurred layer of the size of the screen is drawn again for every picture. The lights of a break are drawn small and once, then moved and scaled.
- **Checked by a machine:** `npm run shape:check` opens every page and looks for what isn't a pill, and for buttons, glows and shadows that something cuts off. `npm run rest:check` counts the pictures per second.
- **The card before a break is a window of ours.** Windows holds notifications back with *Do not disturb* and during full-screen apps, which is just when you watch something. It takes no keyboard focus.
- **Only "pause", never a key.** The play/pause key would start what you had stopped. `assets/windows/media.ps1` asks Windows for its players and pauses the ones that play, except Forty itself. It doesn't read what they play. A player Windows doesn't know (some games, VLC 3) goes on. `scripts/windows-check.mjs` tries it on a real player.
- **Pages are let go.** The glass kit's `adapt()` adds a listener to the window for each bar and can't be taken back, so every toolbar kept its whole page. `ui/liquid/use.js` has one listener for all of them that holds none. `npm run perf:check` walks the pages and fails when they stay.
- **Nothing waits for an animation.** A first version let the old page leave before the new one was built. That took twice as long, so only the new page moves.
- **Not taken over from Focus Point:** its updater, its start with Windows and its own theme switch. Forty has one of each already.
- Tests changed on purpose: the count of covers (every way to play has one now), and the standard settings of the breaks.
