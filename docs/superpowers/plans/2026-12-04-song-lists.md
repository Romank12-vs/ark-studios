# Song lists Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Shared song lists per kind of performance, a one-tap "Song options" WhatsApp message per performance, and picking the client's choices into the performance.

**Architecture:** Pure helpers (defaults, cleaning, list guessing, message text) live in `www/js/core.js` with unit tests; screens, sheets and handlers live in `www/index.html` following its existing `data-act` / `openSheet` / `go` patterns. Lists are stored in `state.settings.songLists`; a performance remembers its pick in `songList`.

**Tech Stack:** Plain HTML/CSS/JS, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-04-song-lists-design.md`

## Global Constraints

- No new dependencies; nothing native (works on iPhone web and Android alike).
- Default lists, in order: Bride, Groom, Couple, Family, Cousins, Sisters, Friends (empty).
- Option line format: `1. Kudmayi (Rocky Aur Rani) – 3:40` (en dash, film and duration only when set); empty list → `—`.
- Template key `options`, name "Song options"; Hinglish and English defaults copied verbatim from the spec.
- Text ≥ 13 px, tap targets ≥ 44 px; every new `case` must be reachable from markup (`test/actions.test.js`).
- Version 1.2.5 (`www/js/version.js`) so the iPhone web version offers the reload.

## Review Focus

- A backup or saved state from before this feature (no `songLists`, performances without `songList`) → default lists appear, nothing lost. (Task 1 test)
- `songLists` present but damaged (non-array, null entries, string durations) → cleaned, no crash. (Task 1 test)
- A performance whose remembered list was deleted → falls back to the guess, never to a missing list. (Task 1 test; Task 3 composer uses `listFor`)
- Song options for a performance when no list matches or the list is empty → sheet still opens, says so, offers the way to fix it. (Task 3, checked in browser)
- Picking songs already in the performance → shown ticked and disabled, never added twice. (Task 4, checked in browser)

---

### Task 1: Core helpers

**Files:** Modify `www/js/core.js`; Test `test/core.test.js`

**Interfaces — Produces:**
- `DEFAULT_LISTS: string[]`
- `defaultSongLists(): {id,name,songs:[]}[]`
- `blank().settings.songLists` = `defaultSongLists()`
- `normalize(s)` → `settings.songLists` cleaned (missing → defaults; array kept, even empty); each performance has `songList: string`
- `listFor(lists, perf): list|null`
- `songOptionsText(list|null): string`

- [ ] **Step 1: Failing tests** in `test/core.test.js`:
  - `song lists: new installs and older saves get the default lists` — `normalize(null)` and `normalize(v2)` give names `DEFAULT_LISTS`, each `songs` `[]`, ids distinct; `normalize({clients:[],settings:{songLists:[]}})` keeps `[]`.
  - `song lists: damaged entries are cleaned` — input `[{name:'Groom',songs:[{title:'A',dur:'x'},null,{dur:-5},{title:'B',artist:'Film',dur:200}]},'junk',null,{}]` → 2 lists (`Groom`, `List`), Groom songs `[{title:'A',artist:'',dur:0},{title:'Song',artist:'',dur:0},{title:'B',artist:'Film',dur:200}]` (ids present); `songLists:'x'` → defaults.
  - `a performance keeps its picked list` — `songList:'L1'` kept, missing → `''`.
  - `listFor guesses from the performance name` — lists Bride, Groom, Couple, Family, Cousins, Sisters, Friends: "Bride entry"→Bride, "Bride's sisters"→Sisters, "Cousins group"→Cousins, "Cousin dance"→Cousins, "BRIDES"→Bride, "Mom and Dad"→null; stored `songList` of Groom on "Bride entry"→Groom; stale stored id → Bride; list "Bride & Groom" matches "Groom and bride dance" but not "Bride entry"; two lists with the same name → first; `listFor([],p)`→null.
  - `songOptionsText numbers the songs` — `[{title:'Kudmayi',artist:'Rocky Aur Rani',dur:220},{title:'Sajna',artist:'',dur:0},{title:'X',artist:'Y',dur:0}]` → `"1. Kudmayi (Rocky Aur Rani) – 3:40\n2. Sajna\n3. X (Y)"`; empty list or null → `'—'`.
- [ ] **Step 2:** `npm test` → the new tests fail.
- [ ] **Step 3: Implement.** `listFor` word rule: lower-case, split on non-letters (apostrophe joins: `bride's`→`bride`), drop a trailing `s` from words longer than 3 letters (`dress`→`dres` is harmless since both sides use it). A list matches when all its words are in the title; its position = max index of its words in the title; highest position wins, ties → earlier list; a list with no words never matches.
- [ ] **Step 4:** `npm test` → all pass.

### Task 2: Settings → Song lists and the list screen

**Files:** Modify `www/index.html`, `www/css/app.css` (only if needed)

**Interfaces — Consumes:** Task 1 data. **Produces:** `getL(id)`, view `songlist` (`go('songlist',{l:id})`), `listSongForm(l,song)`, handlers `newList editList saveList delList openList listMenu newListSong editListSong saveListSong delListSong listSongOrder moveListSong`.

- [ ] **Step 1:** Settings group "Song lists" after Messages: a row per list (`name`, `N songs`) → `openList`; `+ New list` → `newList`; footer copy from the spec.
- [ ] **Step 2:** `songListView()`: back button "Settings", large title name, sub `N songs · total`, `+ Add song` row at top, song rows (title, film · duration) → `editListSong`; empty hint; `⋯` → `listMenu` (Rename list, Reorder songs when > 1, Delete list with Undo). Render switch and `BACK_LABEL` gain `songlist`.
- [ ] **Step 3:** List song sheet: Song (required), Film or artist, Duration; "Save and add another" carries `data-after` = id of the song just added, so a run keeps typed order (first → top, next → right below). Edit has Delete song (Undo).
- [ ] **Step 4:** Reorder sheet reuses the `order-row` markup with `moveListSong`.
- [ ] **Step 5:** `npm test` → pass (every new case reachable).

### Task 3: Song options message

**Files:** Modify `www/index.html`

**Interfaces — Consumes:** `listFor`, `songOptionsText`, `getL`. **Produces:** template key `options`; handlers `sendOptions` (data-c, data-p), `optList` (data-l).

- [ ] **Step 1:** `DEFAULTS.hinglish.options` / `DEFAULTS.english.options` verbatim from the spec; `TPL_NAMES.options='Song options'`; Settings Messages list shows it (after Finalise's position is irrelevant there: append before `tutorial`); `TPL_VARS` adds `{performance}` `{songOptions}`.
- [ ] **Step 2:** `msgVars` fills `performance` from `ctx.pid` (already) and `songOptions` from `ctx.lid` list.
- [ ] **Step 3:** `composer()` for `t==='options'`: title "Song options", performance name under it, chips = one per list (`optList`), selected = `ui.compose.lid`; empty or no list → note with "Add songs to this list" (`openList`, closes the sheet) or "Pick a list above".
- [ ] **Step 4:** `sendOptions` sets `ui.compose={c,t:'options',pid,lid:(listFor(...)||{}).id}`; `optList` sets `p.songList`, saves, re-renders composer.
- [ ] **Step 5:** Songs tab: performance with no songs shows suggest row "Send song options" / sub "From the X list" or "Pick a list" above Add song; `perfMenu` gets "Send song options".
- [ ] **Step 6:** `npm test` → pass.

### Task 4: Pick from a list into a performance

**Files:** Modify `www/index.html`

**Interfaces — Produces:** `pickSheet(c,p,lid)`, handlers `pickFromList` (data-c, data-p, data-l), `savePicks`.

- [ ] **Step 1:** New-song sheet (only when adding) starts with a row "Pick from the X list" / "Pick from a song list" → `pickFromList`.
- [ ] **Step 2:** `pickSheet`: list chips (switching also saves `p.songList`), checkboxes `name="pick"` per song (title, film · duration, no numbers); a song whose title matches one in the performance (case-insensitive) is checked and disabled; Save button `savePicks` label "Add N songs" updated on change ("Add songs" when 0).
- [ ] **Step 3:** `savePicks` appends `{id,title,artist,dur,cut:'',ref:'',tutorial:'',notes:'',steps:{}}` per checked, enabled box in list order; toast "3 songs added"; nothing ticked → toast "Tick the songs to add".
- [ ] **Step 4:** `npm test` → pass.

### Task 5: Check it in the browser and ship

- [ ] **Step 1:** Bump `APP_VERSION` to `1.2.5`.
- [ ] **Step 2:** In the preview (phone width, light and dark): add songs to Groom (typed order kept), send options for a performance (guess, switch, remembered, empty-list note), pick songs into a performance (duplicates disabled), Undo on deletes, Settings template edit.
- [ ] **Step 3:** `npm test` → all pass; commit spec, plan and code.
