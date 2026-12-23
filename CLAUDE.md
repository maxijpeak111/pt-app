# PT App — Project Notes

## What this is

A personal training app for the owner (a beginner coder and trainee personal trainer), used as a
home-screen web app on an iPhone. **Long-term it becomes a public app for other people**, so keep it adaptable.

## How it works now (static app, no servers)

- Plain HTML, CSS and vanilla JavaScript in `docs/`. No build step, no framework, no backend.
- Hosted free by GitHub Pages from the `docs/` folder on `main`: https://maxijpeak111.github.io/pt-app/
- User data lives in localStorage key `pt.v1`. **Cloud save** (`js/sync.js`, More → Settings): every real change is pushed to the
  owner's own PRIVATE GitHub repo as `pt.json` via a fine-grained access key (stored on the device only, key `cloud.token`/`cloud.repo`).
  `state._at`/`_rev` stamp real changes; newer side wins; both changed → user picks. Progress photos (IndexedDB) are NOT synced.
  Never put user data in this (public) repo. File backup/restore still in Settings.
- Installed from Safari: Share → Add to Home Screen.
- Publishing = commit and push to `main`; Pages redeploys in about a minute. Claude can do this from chat.
- The old Next.js app (`src/`, `package.json`, etc.) is legacy and not used; Pages only serves `docs/`.

## Files (`docs/`)

- `index.html`, `style.css`, `manifest.webmanifest`, `sw.js` (network-first service worker), `icons/`, `media/`
- `js/core.js` state, helpers, intensity maths, built-in stretches and exercises
- `js/sessions.js`, `plan.js`, `recover.js`, `fuel.js`, `more.js` (progress/goals), `more2.js` (sleep, meditation, exercises), `more3.js` (your code, settings/backup), `import.js` (calendar import), `app.js` (router)
- Adding a JS file: add it to `index.html` and to the `SHELL` list in `sw.js`; bump `V` in `sw.js` when caching changes.

## Rules

- Design (v28, 23 Dec 2026): shares the Life Planner's look, not identical: white + sea blue by day, slate + gold at night, serif greeting/quote, and a colour per sport (swim blue, run green, bike violet, weights coral). No red/black. Big tap targets, few taps to log. Respect iPhone safe areas.
- Use relative paths only (the site lives under `/pt-app/`).
- Never hard-code the owner's personal data (goals, shifts, quotes, targets). It is user data.
- Keep units and labels configurable where possible; data shapes should be able to carry a user id later.
- Build DOM with `PT.h` (text is always text, never HTML) and `PT.fill` for replacing children.
- Explain things to the owner in plain language.

## Exercise levels, folders, meals (v2 data)

- Each library exercise can have `kind` (strength | cardio | time), `unit`, and `range: {min, max}` = the owner's own
  level 1 (warm-up) and level 10 (max). `PT.atLevel(lib, level)` interpolates; `PT.target(ex, level)` falls back to
  `PT.scaleEx` (global % range) for exercises with no range. First use of an exercise asks for the range.
- Session exercises: `{id, exId, name, kind, level}`. Planned items can override per exercise: `item.levels[exId]`;
  `PT.levelOf`, `PT.itemLevel` (average). Sessions are built from folders (`PT.FOLDERS`, by tag) via `PT.browseSheet`;
  a whole saved session can be stacked in. Type and tags are derived from the exercises.
- Foods are per usual portion (`portion` label, optional `portionG`, macros for that portion); meals/plates use `qty`
  in portions. Add meal = slot → stack foods from groups (`PT.FOOD_GROUPS`) and usual meals → optional save as usual meal.
- Calorie target: rest-day targets + `settings.hardKcal`; `PT.dayLoad` (0–10 from planned levels) scales extra kcal,
  which goes to carbs (`PT.dayTargets`).
- `PT.migrate()` upgrades v1 data (foods per 100 g → portion of 100 g; meal grams → qty) and runs on restore too.

## Calendar import

- Plan tab → Import calendar (also in More → Settings). Copies a prompt for any Claude chat with calendar/Notion access;
  the user pastes the JSON reply back. Format: `{"ptImport":1,"days":[{date,shift,events,sessions,note}]}` (see `PT.IMPORT_PROMPT`).
- Shifts replace that day's shift; imported events (`imported: true`) are replaced on re-import; hand-added events kept;
  sessions matched to saved sessions by name (case-insensitive), skipped if already planned that day.
- Plan days now have an `events` array: `{id, title, start, end, imported?}`.

## v3 redesign (Nov 2026, in stages; influenced by the owner's Life Planner app but a SEPARATE app — no habits, no data shared)

- Workflow: owner logs changes in chat → Claude edits `docs/`, pushes to `main` → owner refreshes. Never break `pt.v1` data:
  only add fields with defaults, never rename/remove.
- Tabs: Today · Calendar (`#/plan`) · Sessions (`#/library`) · Progress · More. Journal and Fuel live in More. Old routes still work.
- `js/today.js`: Today screen (`PT.views.today`): painted coastal road-run header by sun phase (`PT.phase`, Manchester sun times)
  → day quote (`PT.dayQuote`: built-in straight-talk lines matched to rest/hard/shift/easy day, every 3rd day one of the owner's
  `state.quotes`) → training card with "✓ Done as planned" (fills actual from plan/target, completes the day) → Fuel left
  (foldable) → Recovery cool-down (foldable, `PT.stretchBlock`). ＋ button (`PT.quickAdd`): day picker → Session / Meal / Recovery / Event.
- Theme: `settings.theme` auto|light|dark; auto = `html.light` by day, dark after sunset (`PT.applyTheme`). Light overrides in style.css.
- Calendar (`plan.js`): Week · Month · Day switch (`calMode`); month grid (`monthView`); day view has ‹ › day arrows;
  `PT.weekShiftsSheet(ws)` = shifts for a whole week with usual-shift chips, "Save + next week".
- Sessions tab (`recover.js` library view): sport tiles Strength · Run · Swim · Bike · MMA · Recovery → `#/library/sport/<id>`
  (saved sessions of that sport + its exercises), then the libraries.
- Swims: laps entries have `en.stroke` (`PT.STROKES`); pace /100m from sets × laps × pool (`settings.poolM`, 18 m); both go into logs.
- Saved sessions can carry `routineIds` (recovery routines); days holding that session (`en.fromSession`) get them first.
- Recovery routines: `routine.forTags` = folders that auto-add the routine on days containing them; several combine (`PT.stretchList`).
- Goals are TRAINING ONLY (owner: no money/life goals here): `PT.trainingArea()` picks the Athletic/Training area (`state.trainingAreaId`), other areas stay saved but hidden; More → Goals redirects to Progress. Owner adds goals himself as simple names ("Complete a marathon") with simple steps.
- Goals (`js/goals.js`): items in `state.goalAreas[].items` now have `steps: [{id,title,done,sessionId?,date?}]`. Progress opens with
  goals (`PT.goalsBlock`), goal page `#/progress/goal/<id>` (add/edit/reorder steps, "Place in calendar" puts the step's session
  — or an event — on a day tagged `goalId`/`stepId`). Today shows "Why today matters" (`PT.whyBlock`) for steps on that day.
  Training blocks (multi-week) are a later upgrade.
- Claude updates (`js/updates.js`): add entries to `docs/updates.json` (unique `id`, never reuse). Applied automatically on open,
  copy of data first in `pt.v1.preupdate`, ids stored in `state.appliedUpdates`. Only ADDS (new ids/names): sessions, exercises,
  customStretches, routines, foods, meals, quotes, goalAreas (+items, +steps), goalSteps [{goalId|goalMatch, steps}].
  Repo is PUBLIC — no personal details in updates.json.

## Status

All planned features are built: session builder and merge, weekly planner with shifts, intensity slider,
logging, goals/progress, recovery (stretches, sauna/bike/walk), nutrition, sleep, meditation,
exercise library with demo links, personal quotes/principles, backup.
Not yet checked on a real phone. Ideas for later: barcode scanning, accounts and sync for a public version.

## v21 (10 Dec 2026): plan placement + exercise notes
- Session exercises carry `notes` (cue/target text); `PT.makeEntry` copies it to the day entry as `en.note`, shown under the
  exercise on the day (task row), on Today, and editable in the entry card and the session editor. Sessions can have `notes` ("about").
- updates.json `data.plan: [{date, note, sessions:[{name, set:{"<exercise name>": {sets,reps,kg,laps,time,distance,rounds,notes}}}]}]`
  places saved sessions on dates with planned amounts written in (`en.plan`), tagged `fromUpdate`; skips a session already on that day;
  day note prepended once. Update `2026-12-10-triathlon-jan-2027`: 22 triathlon sessions (ids `tri27-*`) + January 2027 guide days
  (Mon–Wed off assumed; owner moves days to his real rota).

## v25 (15 Dec 2026): Session Library + swapping out an older plan
- updates.json `data.replaces: { plans: [older update id], sessions: [ids] }` (`replaceOld` in updates.js): takes off what that older
  update placed, from today on, unless logged or the day is completed; copy in `state.replacedPlan[updateId]`; unedited, unused
  shipped sessions are removed. Tracked in `state.plansReplaced`, so it self-repairs if old cached code took the update in first.
  New session names must differ from the old ones (names are matched case-insensitively).
- Plan sessions can have `skip: ["<exercise name>"]` (short versions).
- Update `2026-12-15-session-library-jan-2027`: 29 sessions (ids `lib27-*`, names match the owner's Session Library in Notion) and
  January 2027, replacing `2026-12-10-triathlon-jan-2027`. Optional sessions are day notes, so they never count as missed.
- `sw.js` fetches with `cache: 'no-cache'` so code and data never arrive half old, half new.

## v26 (23 Dec 2026)
- updates.json `data.unplan: [{date, from:[update ids], clearNote?, note?}]` takes sessions an earlier update placed off one day (never logged or hand-added ones; copy in `state.replacedPlan`). Used to clear 12 Jan 2027.

## v27 (23 Dec 2026): own after-training routines
- updates.json `data.sessionRoutines: [{sessions:[ids], routines:[ids]}]` attaches recovery routines to saved sessions. Update `2026-12-23-stretch-routines`: 6 routines (ids `rt27-*`, stretches `st27-*`) on the `lib27-*` sessions; several sessions in a day combine without repeats.
- A day with attached/auto routines shows only those (`SHOW` = fixed count); generic matches sit under Show more. Weak point sessions carry their own mobility exercise.
- Note: attaching a routine changes a session's print, so a later `replaces` will keep that session unless handled.

## v28 (23 Dec 2026): Life Planner look, session cards, weekly totals, moving sessions
- The app is FIRST a training organiser/planner. PT course knowledge stays out (owner will build a separate study app). The app may be renamed later.
- `js/cards.js`: `PT.dayGroups(date)` groups day.exs by saved session (`fromSession`), else by sport (view only, nothing new stored). `PT.sessionCard` (Today; tap to open, done as planned per session), `PT.weekTotalsBlock(ws)` (swim laps, run km, bike min, weights sessions, done / planned), `PT.sessionSheet`, `PT.moveSheet` / `PT.moveSession` (logged sessions stay put). `PT.dayTitle` now uses session names.
- Colours: `.sp-<sport>` sets `--sp`. `--red`/`--red2` are now the accent (blue/gold); `--on` = text on accent; `--miss` = missed. Styles are the v28 block at the end of style.css.
- More: Food, Recovery, Training, App; photos, sleep, meditation, journal, your code sit under "Everything else" (nothing deleted).
