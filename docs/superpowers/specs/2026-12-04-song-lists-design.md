# Song lists: ready-to-send song options per performance

Date: 2026-12-04
Status: Reviewed by a builder (three calls settled, marked "Builder's call"), awaiting the owner's approval
Builds on: the shipped app (v1.2), `www/index.html` + `www/js/core.js`

## 1. Why

When a client signs, the studio first agrees the performances with them (Bride entry, Groom entry,
Family dance, Cousins group…). The next step is choosing songs. Today the choreographer types out
song suggestions for each performance by hand in WhatsApp, every time, for every client.

The suggestions depend on **who is performing**: the groom gets different songs from the bride, the
family from the cousins. They do not depend on the client. So the studio wants to keep one list of
go-to songs per kind of performance, shared by all clients, add new songs as they release, and send
the right list to a client in one tap, already formatted, with each song's duration.

**Success:** once the performances are added for a client, sending the song options for one of them
takes three taps or fewer (open performance → Send song options → Send on WhatsApp), with no typing.
When the client replies with their picks, adding those songs to the performance needs no typing either.

## 2. Goals, non-goals, anti-goals

Goals
- A library of song lists (one per kind of performance), shared by all clients, edited in Settings.
- Each song in a list has a name, an optional film or artist, and an optional duration.
- A "Song options" WhatsApp message for one performance, built from its list, numbered, with durations.
- The app guesses which list fits a performance from its name and remembers a different pick.
- Picking songs from the list straight into a performance (title, film, duration copied).

Non-goals (this round)
- Links (YouTube etc.) on list songs. The client gets names, films and durations only.
- Sending a list to someone who is not a client in the app.
- Saving a song typed into a performance back into a list.
- One combined message covering several performances (the studio sends one per performance).
- Starter songs. The lists start empty; the studio fills them.

Anti-goals
- Lists that are tied to one client, or copied per client: then updating for a new release means
  updating many places.
- Typing the same song (and its duration) twice: once in the list, again on the performance.
- Losing the lists when "Delete all data" is used to clear clients: they are studio templates, like
  the message templates, and survive it.

## 3. Approaches considered

- **A. Each list is a written message** (like the existing templates): free text including song names
  and durations. Most formatting freedom, but updating a long text block on an iPhone for every new
  release is fiddly, durations are typed by hand, and nothing connects to the performance's songs.
- **B. Each list is a list of songs, with one shared message wrapper (chosen by the owner).** Adding a
  release is one "Add song" form; the message is generated; songs can be picked into a performance with
  their durations. Less layout freedom, mitigated by an editable wrapper template and editing the
  message before sending.

## 4. Data

Stored on the device with everything else, and inside backup files (backups already contain
`state.settings`).

- `state.settings.songLists`: array of lists, in the owner's order.
  - list: `{id, name, songs: [song…]}`
  - song: `{id, title, artist, dur}`; `artist` is the film or artist (may be empty), `dur` is seconds
    (0 when unknown), same meaning as a performance song's `dur`.
- `performance.songList`: id of the list the owner picked for that performance, or `''` (not picked:
  use the guess).

Because they live in `settings`, the lists survive "Delete all data" (it keeps settings) and are
replaced by a restored backup (like templates).

`normalize` (core.js) must:
- create the default lists when `songLists` is missing (new install or a backup from before this
  feature): **Bride, Groom, Couple, Family, Cousins, Sisters, Friends**, all empty;
- keep an existing array as it is, including an empty one (the owner deleted every list);
- clean each list and song (missing ids get one, missing name → "List", missing title → "Song",
  missing artist → '', `dur` not a finite number ≥ 0 → 0), and drop entries that aren't objects;
- keep `performance.songList` (string, default '').

`blank()` includes the default lists, so a new install shows them.

## 5. Which list a performance uses

`listFor(lists, performance)` (pure, in core.js, tested):
1. If `performance.songList` names a list that still exists, use it.
2. Otherwise guess from the performance **title**: split the title and each list name into words
   (lower case, letters only, a trailing "'s" or "s" removed, so "Brides", "Bride's", "Sisters" match
   "bride", "sister"). A list matches when every word of its name is in the title. If several match,
   the one whose words appear **latest** in the title wins ("Bride's sisters" → Sisters, "Bride entry"
   → Bride); on a tie, the earlier list.
3. No match → no list. The message sheet then asks the owner to pick one.

*(Builder's call, from review:)* no special case for titles naming two kinds ("Bride & Groom dance"
guesses Groom, not Couple). A wrong guess is one tap to fix and is remembered for that performance.

When the owner taps a different list in the message sheet, it is saved as `performance.songList`.

## 6. Screens

### Settings → Song lists

A new group in Settings, right after **Messages**:

```
SONG LISTS
  Bride                         8 songs  ›
  Groom                         5 songs  ›
  Family                        0 songs  ›
  …
  + New list
Lists are shared by all clients. Send one from a performance on a client's Songs tab.
```

"New list" opens a sheet with a name field. Tapping a list pushes a **list screen** (like other pushed
screens: back button "Settings", large title = list name):

```
‹ Settings                       Groom                     ⋯
  5 songs · 15:40
  [ + Add song ]
  Kudmayi                       Rocky Aur Rani     3:40
  Sajna Ve Sajna                Chandni            2:55
  …
```

- **Add song** opens a sheet: Song (required), Film or artist, Duration ("3:40", same input as the
  performance song form). "Save and add another" like the performance song form. A new song goes to
  the **top** of the list (new releases are what clients ask about first); Reorder moves them.
  *(Builder's call, from review:)* songs added in one run of "Save and add another" keep the order
  they were typed in: the first goes to the top, each next one right below the one before. So typing
  a whole list in on first use doesn't come out reversed.
- Tapping a song opens the same sheet to edit it, with a red "Delete song" row (with Undo).
- The `⋯` menu: Rename list, Reorder songs (the same up/down sheet as performance songs), Delete list
  (with Undo). Moving lists up and down in Settings is left out unless the builder finds it cheap
  (same up/down pattern).
- Empty list: a short line "Add the songs you suggest for this kind of performance."

### Client → Songs tab

- A performance with **no songs yet** shows a suggest-style row above "Add song":
  `[WhatsApp icon] Send song options` with the sub-line "From the Groom list" (or "Pick a list" when
  nothing matches). This is the moment in the workflow when options are sent.
- The performance `⋯` menu always has **Send song options**, for when more songs are needed later.

### Song options message

Opens the existing message sheet (same recipient line, editable text, Send on WhatsApp, Copy text),
titled "Song options", with the performance name under the title. Instead of the message-type
chips, it shows **one chip per list**, the current list selected; tapping a chip rebuilds the text
and remembers the pick. If the list is empty, the sheet says so and offers "Add songs to this list"
(opens the list screen).

Message template key `options`, shown in Settings → Messages as "Song options", editable and
resettable like the others. Defaults:

Hinglish
```
Hi {client} 😊

*{performance}* ke liye kuch song options:

{songOptions}

Jo songs pasand aayein, unke number bata dijiye. Phir hum duration aur editing plan karenge 🙏

— {studio}
```

English
```
Hi {client} 😊

Here are some song options for *{performance}*:

{songOptions}

Just reply with the numbers you like, and we'll plan the durations and editing 🙏

— {studio}
```

`{songOptions}`, built by a pure, tested helper in core.js: one numbered line per song in list order,
`1. Kudmayi (Rocky Aur Rani) – 3:40`; the film part only when set, the duration part only when set;
"—" when the list is empty. `{performance}` is the performance title. All existing variables still work.
The template is added to the Settings variable help.

### Adding the client's picks to the performance

The "New song" sheet of a performance gets a button at the top, **Pick from the Groom list** (the list
from section 5; "Pick from a song list" when none). It opens a sheet with the list chips and the list's
songs as checkboxes; songs already in the performance (same title, ignoring case) are shown ticked and
disabled. The save button reads "Add 3 songs". Each picked song is added to the end of the performance
with its title, film and duration, and no steps done (the owner ticks "finalised" as usual).

*(Builder's call, from review:)* the pick sheet shows song **names without numbers**. The numbers in a
sent message are positions in the list on the day it was sent; the list changes as songs are added,
reordered or deleted, so today's numbers can point at different songs. The sent message in the
WhatsApp chat is the record: she reads "2 = Sajna Ve Sajna" there and ticks it by name. Nothing about
what was sent is stored.

## 7. Constraints

- Plain HTML/JS in `www/index.html` and `www/js/core.js`, no new dependencies; follow the existing
  patterns (pushed views via `go`, sheets via `openSheet`, `data-act` handlers, `toast` with Undo).
- Must work on the iPhone web version and the Android app alike; nothing native.
- Existing tests stay green; `test/actions.test.js` requires every new handler to be reachable.
- Saved data from before this feature, and older backup files, load without loss.
- Text 13 px minimum, 44 px tap targets, both themes (existing CSS rules).

## 8. Left to the builder

- Exact copy of hints and toasts, icons, and whether the list screen shows the total duration.
- Whether reordering lists in Settings is worth adding now.
- Tests: core helpers (`normalize` defaults and cleaning, `listFor`, the options text) as unit tests;
  UI wiring checked in the browser preview.
