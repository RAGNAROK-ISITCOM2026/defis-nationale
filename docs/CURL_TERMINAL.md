# Terminal version — "curl-moi ça"

How Chronicle Archive answers `curl` with an 80-column text app at the same URL
where browsers get the 3D museum. Written for the Othila Academy / Niort Tech
challenge "curl-moi ça" (Nuit de l'Info 2026).

```sh
curl -sL --max-time 10 https://ragnarok.buildcom.tn
```

---

## 0. From the original website to this version

This section tells the story of the change: what the site was, what blocked
the challenge, and each step that turned it into the current version. The
commits are named "update" in git, so each step is identified by its commit
hash and the files it touched.

### Where we started (commit `38c8039`)

Chronicle Archive was a **purely static single-page app**, built from the
Phaser + React + TypeScript template:

| Part | What it did |
|---|---|
| `src/App.tsx` (React) | The flow: briefing → access form → capsule → transit → museum |
| `src/game/scenes/*` (Phaser) | Draws the observatory backdrop and the capsule cockpit and jump |
| `src/game/components/MuseumExperience.tsx` (Three.js) | The walkable 3D museum, exhibits, mini-map, "Add story to journal" |
| `src/game/data/timelineEvents.ts` | The content: 14 exhibits (11 documented with sources, 3 imagined futures) |
| `vite/` | Builds everything into `dist/` as static files, hosted on Vercel |

**What curl saw at that point:** `index.html`, an empty
`<div id="root"></div>` plus a `<script>` tag. All the content is drawn by
JavaScript in the browser, so a terminal got a blank HTML shell and nothing
else.

### The diagnosis

Reading the code turned up two blockers and one asset.

| | Finding | Consequence |
|---|---|---|
| ✕ | **No server at all.** Vite builds static files; a static host returns the same `index.html` to every client. | Nothing could tell curl from a browser. We needed code that runs on each request. |
| ✕ | **All state lived in the browser.** The journal was React state (`recoveredMemories` in `App.tsx`); the traveller name was in `sessionStorage`. | A curl action could never show up in the browser, and the reverse. The interaction level was impossible. |
| ✓ | **The content was already separate from its display.** `timelineEvents.ts` is plain data with no rendering code. | A second renderer could read the same array. No content had to be rewritten or copied. |

### Step 1: design before code

Before touching the repo:

1. **Concept:** one server, one data set, two renderers, chosen by the `Accept`
   header. The journal moves from browser memory to a store both clients share.
2. **Style mockup:** a throwaway script, kept outside the repo, rendered the
   real exhibits as terminal screens. It checked every line against 80
   columns and showed the screens with real colours. That fixed the visual
   language before any project code existed:
   - gold = documented, cyan = imagined, matching the museum's two wings;
   - a gradient block-letter logo, a timeline axis, a red "ARCHIVED" stamp;
   - an **append-only** animation, because the jury reads a recorded copy first
     (see §4).
3. **Hosting check:** the site is on Vercel. The Vercel docs confirmed that
   `vercel.json` rewrites can't do this (static files win), so the plan used
   **Routing Middleware**, which runs before static files.

### Step 2: the rendering layer (commit `4da88ad`)

All pure functions, no I/O, built from the mockup:

- `src/terminal/ansi.ts`: 80-column helpers (`box`, `rule`, `wrap`, `center`, colours).
- `src/terminal/bigText.ts`: the 3-row block font.
- `src/terminal/screens.ts`, `exhibitScreen.ts`, `exhibitArt.ts`, `journalScreen.ts`, `capsule.ts`: the screens.
- `src/journal/journalStore.ts`: the storage adapter (Upstash Redis over REST, or in memory).
- `src/game/data/exhibitLookup.ts`: find an exhibit by id or by year.

### Step 3: wiring it to HTTP and to the web app (commit `f2db5bf`)

- `src/terminal/router.ts`: detects the client, maps URLs to screens, handles
  `curl -d`, streams the animation.
- `middleware.ts`: the Vercel entry point.
- `src/journal/journalApi.ts` + `journalClient.ts`: `GET/POST /api/journal`,
  so the 3D museum reads and writes the **same** journal as curl.
- **The only edits to the original app:** `App.tsx` posts each collected story
  and refreshes the crew counts every 10 s, and `MuseumExperience.tsx` shows
  "COLLECTED BY N TRAVELLERS" and the crew total. The Phaser scenes, the
  Three.js museum code, `style.css` and `index.html` were not touched.
- `scripts/serve-terminal.ts` plus a Vite `/api` proxy: test both sides
  locally with real curl.
- `tests/terminal.test.ts`. These tests caught three real problems before
  deployment:
  - with a long Vercel hostname, two journal lines went past 80 columns, so
    they were shortened;
  - the longest exhibit description (`nuit-2026`) and its navigation bar
    overflowed, so the description now wraps and the collect hint has its own
    line;
  - a coloured quote mark reset the grey of the text after it, so the line was
    simplified.

### Step 4: documentation (commits `196c023`, `d167e9f`)

A README section with the commands and local workflow, and `.env.example`
declaring the Upstash variables.

### Step 5: going live and adding Redis

Vercel runs many short-lived instances, so in-memory state can't be shared.
Upstash Redis was connected to the project (§5 explains why it is needed).

### Step 6: first production bug, every page answers 500 (commit `5618d49`)

**Symptom:** `500 MIDDLEWARE_INVOCATION_FAILED` for browsers *and* curl.

**Cause found:** the middleware returned *nothing* to mean "let the static site
answer". The Vercel docs show `next()` from `@vercel/functions` for that, and
reading that package's source showed `next()` is just an empty response with
`x-middleware-next: 1`.

**Fix:**
- return that response explicitly, with no new dependency;
- move routing into `src/server/requestHandler.ts`, loaded with a dynamic
  `import()` inside a `try`. Browsers always fall through to the site, and
  curl gets the real error message;
- `tests/middleware.test.ts` as a regression test.

### Step 7: second production bug, still 500 (commits `36c27ae`, `b7921f8`)

**Symptom:** still 500, even on `/favicon.png`. The new code would have passed
that file through, so the crash happened **while loading** the middleware,
before any of our code ran. GitHub showed that Vercel's build had succeeded,
so the new code was live.

**How it was found:** we ran `vercel build` locally on a copy of the project
and looked at what Vercel deploys (`.vercel/output/functions/middleware.func/`).
Vercel compiles each file **on its own, without bundling**, and the compiled
JavaScript still said `import './ansi.ts'`, while only `.js` files ship.

**Fix:**
- `tsconfig.json`: `"rewriteRelativeImportExtensions": true`, so compiled
  imports point at `.js`;
- `package.json`: `"type": "module"`, so the compiled ES modules load as ES
  modules on any Node version;
- `log.js` renamed `log.cjs`, because it uses CommonJS `require`.

**Verified** by running Vercel's compiled output with Node (browser → continue,
asset → continue, curl → terminal, POST → stamp), then live after deploy:
`curl -sL --max-time 10 https://ragnarok.buildcom.tn` showed the home screen,
and the browser got the normal site with status 200.

### Before and after

| | Before (`38c8039`) | After |
|---|---|---|
| `curl` on `/` | empty HTML shell | 80-column home screen with logo, pitch and commands |
| Screens for curl | none | home, timeline, 36 exhibit pages, journal, crew profile, time-jump animation with a capsule challenge |
| Server code | none (static only) | Vercel Routing Middleware |
| Journal | per browser tab, lost on reload | shared crew journal in Redis, visible to curl and the 3D museum |
| Website for browsers | the 3D museum | the same 3D museum, plus crew counts |
| Tests | none | 26 `node:test` checks tied to the challenge rules |
| New npm dependencies | — | none |

---

## 1. The idea in one picture

One deployment, one set of data, two renderers. The server reads the request
headers and picks the renderer.

```
                         request
                            │
                            ▼
                ┌───────────────────────┐
                │     middleware.ts      │   Vercel Routing Middleware:
                │ (runs before the CDN)  │   runs before static files
                └───────────┬───────────┘
                            ▼
              src/server/requestHandler.ts
                            │
     ┌──────────────────────┼─────────────────────────┐
     │                      │                         │
 /api/journal        path has a "." or         everything else
     │               Accept has text/html       (curl, wget, HTTPie)
     ▼                      │                         │
 journalApi.ts              ▼                         ▼
 (JSON for the web)   continue → static site     terminal/router.ts
                      (React + Phaser + Three)   (text/plain, ANSI)
```

Both renderers read the same exhibit data, `src/game/data/timelineEvents.ts`.
Nothing is copied. Edit an exhibit there and the 3D museum and the terminal
change together.

---

## 2. Telling curl apart from a browser

`src/terminal/router.ts` → `wantsTerminal()`:

```ts
return !(headers.get('accept') ?? '').includes('text/html');
```

| Client | `Accept` header | Gets |
|---|---|---|
| Chrome / Firefox / Safari | `text/html,application/xhtml+xml,…` | the website |
| `curl`, `wget`, HTTPie | `*/*` | the terminal |
| Link previews, crawlers | include `text/html` | the website |

We match on `Accept` rather than on `User-Agent`, so any terminal client works,
not only `curl`. Paths that contain a dot (`/assets/index-….js`, `/style.css`,
`/favicon.png`) always go to the static site, even for curl.

---

## 3. Screens (the "parcours")

Each URL path is one screen. Every screen is a **pure function that returns an
array of lines**. It does no I/O, so tests can check it as plain strings.

Every screen shares the same frame (the capsule opens with its animation
instead of the status bar), a layout inspired by terminal dashboards such as
`htop`/`abtop`:

- **status bar** (first line): `◆ CHRONICLE ARCHIVE › TIMELINE … ◷ 01:50 Paris  36 ◆  6 ★`,
  i.e. where you are, the Paris clock, the exhibit count and, when the screen
  already read the journal, the total number of collections;
- **numbered panels** (`¹MISSION`, `²COMMANDS`, …): rounded frames with
  the section title in the top border, sometimes two half-width panels side by side;
- **route bar** (last line): all seven routes, with the current one lit. It uses
  concrete paths (`/exhibit/higgs`, `/capsule`), never `<placeholders>`, so it
  can be pasted and the root never contains anything that looks like an HTML tag.
  Seven routes fill the 80 columns exactly with two-space gaps, so the capsule
  is listed as `/capsule` (2046 by default) and `?plain` only in the home
  `³COMMANDS` panel.

The screens carry the same content as the web routes: the timeline's **eras**
and **rarity** (`src/game/achievements/eras.ts`), the exhibit's **gallery**
(`galleryIndex` in `exhibitLookup.ts`, named per language in `text.ts`), the capsule's records, challenge and
2046 finale (`capsuleQuestion` in `challenges.ts`), and the profile's points
and ranks (`src/game/state/scoring.ts`), the decade **landmarks**
(`milestones.ts`), the exhibit highlights and year spans (`timeline.json`, French
in `content.fr.ts`), the museum characters' lines (`npcs` in `en.ts`/`fr.ts`) and
the finale text (`finale` in the same files). Each of those has one owner that the
web pages and the terminal both import. curl has no traveller of its own, so
nothing is "sealed": every record is shown, and the shared journal stands for
what the crew has recovered.

| Command | Screen | File |
|---|---|---|
| `curl SITE` or `/help` | Home: gold title band, a pixel-art hero (a time portal over the Paris skyline at dusk) with its violet caption band, block-letter logo, `¹MISSION` (the purpose in exactly three lines, as the brief asks), then straight into the `²COMMANDS` table, with no other panel between them so nothing else reads as part of the purpose. Does not read the journal, so the elimination route never waits on Redis | `src/terminal/screens.ts` |
| `curl SITE/timeline` | Streamed: the axis panel draws slowly, then the rooms cascade in like a departures board (about 1.4 s). `¹THE LIVING TIMELINE`: axis 2006 → 2046 with a braille sparkline of journal counts above it and "N / 36 achievements recovered by the crew"; then one room per era (Early Digital Age, The Connected Present, Future Projection) with rarity pips (◆ filled, ◇ empty) and a ★ column; the five decade landmarks are marked ✶ and a span of years rides at the end of its title (`(2024–26)`); the 2026 "you are here" row closes the Connected Present | `src/terminal/screens.ts` |
| `curl SITE/exhibit/higgs` or `/exhibit/2012` | Streamed: a three-step retrieval log ("decrypting record 2012/HIGGS ··· ok"), then the hologram card scanned in row by row (about 1.5 s). One exhibit: ASCII art for its category, era with its years and material ("2006–2020 · Archive de terminal"), big year (or span), the "✶ 2010s REPÈRE" badge on landmarks, rarity with its note, gallery, text, the key capabilities as a ▸ list when the exhibit has them, one line from a museum character of that gallery (picked by the exhibit's place in it), source (for Doc Agent, "Try Doc Agent" with the app's `/workspace` link, which redirects to the same login page as the web's 91-column link), crew stars (★ collected, ☆ empty), prev/next (the timeline at either end) | `src/terminal/exhibitScreen.ts`, `exhibitArt.ts` |
| `curl SITE/journal` | The crew's shared journal: `¹PROGRESS` and `²BY WING` panels, `³COLLECTED` table with gradient bars, `⁴STILL IN THE ARCHIVE` | `src/terminal/journalScreen.ts` |
| `curl -d "id=higgs" SITE/journal` | Streamed, only after the store saved it: "verifying exhibit" and "inking the archive stamp" log lines, the red "ARCHIVED" stamp coming down line by line, then the same journal (about 1.7 s); the collected row is highlighted with `+1` | `src/terminal/journalScreen.ts` |
| `curl SITE/capsule/2046` | Time-jump animation, the era and the exhibit you land on, then `¹RECORDS` (that year's, or the two nearest), `²CAPSULE CHALLENGE` with numbered choices and how often the crew solved it; at 2046, an "INCOMING SIGNAL" that clears from noise over three lines, then the finale: the museum's closing text, "N / 36 achievements recovered by the crew" (left out when the journal is unreachable) and "TO BE CONTINUED · Chapter II · The Multiverse" | `src/terminal/capsule.ts` |
| `curl -d "answer=4" SITE/capsule/2046` | Three fireworks burst over a correct answer, a short "SIGNAL LOST" static over a wrong one, then the verdict, every choice marked ✓/✕; a correct answer is saved to the shared crew record. The answer may be the number or the text; anything else is a 400 | `src/terminal/capsule.ts` |
| `curl SITE/spin` | Lucky Time Spin, the web `/spin` game: `¹LUCKY TIME SPIN` with the rules, a reel of years that slows down and stops on a random year (gold for history, cyan for imagined years), "TIME SELECTED · 2017" in block letters with whether it is documented history or a museum scenario, then `²2017 · 5 QUESTIONS` (each with 4 numbered answers, and in imagined years a REAL SCIENCE or MUSEUM SCENARIO tag), the exhibits the quiz is about, and the answer command. `/spin/<year>` opens a year directly, without the reel; a year outside 2006–2046 is a 404. Questions, answers, explanations and ranks come from `src/game/spin/` and `spin` in `en.ts`/`fr.ts`, the files the web page uses | `src/terminal/spinScreen.ts` |
| `curl -d "answers=2,1,4,3,1" SITE/spin/2017` | A scoring log, fireworks for a Master of Time (40 points or more), then `¹TIME REPORT` (score out of 50, right and wrong counts, rank and its note, as on the web), `²QUESTIONS` (each marked ✓/✕ with your answer, the right one and the explanation), `³WHY THIS YEAR MATTERS`, and "spin again". Answers may also be written `2 1 4 3 1` or `21431`; anything other than five numbers from 1 to 4 is a 400. The web adds the points to the traveller's museum score; curl has no traveller, so nothing is saved | `src/terminal/spinScreen.ts` |
| `curl SITE/profile` | The crew's profile: `¹TRAVELLER` rank, `²TOTAL SCORE` with progress to the next rank, `³STATS`, `⁴FIELDS OF DISCOVERY` bars, `⁵HOW TO EARN POINTS` | `src/terminal/profileScreen.ts` |
| any other path | 404 with the command list | `src/terminal/screens.ts` |

Add `?plain` to any URL to strip all colour codes.

### Languages: French by default, `?lang=en` for English (`src/terminal/text.ts`)

The challenge is French, so a plain `curl https://ragnarok.buildcom.tn` (the
jury's command) answers in French; `?lang=en` switches any screen, GET or
POST, to English (`?lang=fr` is accepted too). Routes, payloads and the shared
Redis state are the same in both languages; only the visible text changes.

- **One source for the content.** Exhibit texts come from the website's
  `src/i18n/content.fr.ts`; eras, rarity, categories, ranks, the capsule
  question wording and the 2046 finale from `src/i18n/fr.ts` and `en.ts`. The
  terminal never copies them. Only the terminal's own labels (panel titles,
  hints, log lines, the three mission lines) are in the `TEXT` table of
  `text.ts`, typed so French must provide every English key.
- **Why not reuse `content.ts`'s `localizeEvent`:** it imports React, which the
  unbundled middleware cannot load. `text.ts` has a three-line pure copy. The
  i18n files it does import hold only data and type-only imports; the
  middleware test loads French screens to prove it.
- **Lookups keep the original event.** `localizeEvent` returns a copy, so code
  that finds an exhibit's place (`TIMELINE_EVENTS.indexOf`) uses the original
  and only the printed text is translated.
- **Links keep the language.** In English every printed command carries
  `?lang=en` (`link`, `curlCommand`, `curlHint` in `screens.ts`), so following
  a hint stays in English; the route bar's rule reads "add ?lang=en". A URL
  that also holds `?plain` is printed in quotes, `curl "…/?plain&lang=en"`,
  because an unquoted `&` ends the command in every shell. The home command
  list ends with the switch to the other language.
- **Capsule answers in either language.** The challenge is shown as on the
  web (`challengeText`, after `content.ts`): options are stored as neutral
  values (an exhibit id, a category key) and printed by name. `answer=` takes
  the number, the value, or the name in French or English.
- **Width.** French runs longer. Where a hint and its command don't fit on one
  line, `hintLines` puts the command under the label; if the command alone is
  too wide (only with a long host, a long id and `?lang=en`, never on
  `ragnarok.buildcom.tn`, whose worst case is 77 columns), it breaks before
  the URL with a shell line continuation (`\`). The capsule's answer command
  moves under its panel when it can't fit inside. The block font has no room
  for an accent, so "À SUIVRE" draws À like A.

Every command printed on screen is a full link built from the request
(`url.origin`, e.g. `curl https://ragnarok.buildcom.tn/timeline`), so the jury
can copy and paste it. A bare host would not work: curl then uses `http://`,
and Vercel answers http with a 308 redirect to https before our code runs, so
curl without `-L` only prints "Redirecting...". Full links are long, so
`hintLines` drops a command under its label when the pair would pass 80
columns. No screen prints `<placeholders>`; examples are concrete
(`/exhibit/2012`, `-d "id=higgs"`).

### Layout rules (`src/terminal/ansi.ts`)

- `SCREEN_WIDTH = 80`. Every helper (`box`, `rule`, `center`, `padEnd`) measures
  the **visible** width, with ANSI codes stripped.
- `box` takes a `width`, so `sideBySide` can place two 40-column panels in one
  row; `numbered` writes the superscript section title; `truncate` cuts table
  cells with `…`; `gradientMeter` and `sparkGlyph` draw the bars and braille columns;
  `band` draws a full-width line of solid colour (the home title and caption).
- The highlighted row (`highlightRow`) sets its text colour together with its
  dark background, so it stays readable on light themes; `?plain` keeps the `►`
  marker, so the selection is still visible without colour.
- Meaning never depends on colour alone: empty journal stars are `☆`, not a dim `★`.
- `wrap()` word-wraps text and **hard-splits words longer than the line**. Long
  source URLs (the FDA one is about 118 characters) would otherwise go past 80.
- Colours are 256-colour codes, and each one resets only the foreground, so
  bold text inside them survives.
- Colours have meanings that match the web museum: **gold** = documented
  history, **cyan** = imagined future. Body text keeps the terminal's own
  colour, so screens read on light and dark themes.
- The commands table goes to two columns only when it fits in 80. Otherwise
  each description drops under its command, because a long custom domain
  could overflow.

### Pixel art (`src/terminal/pixelArt.ts`)

- Each character is `▀`: its foreground colours the upper pixel and its
  background the lower one, so one 80-column line holds 80 × 2 pixels. The home
  hero is 80 × 30 pixels, 15 lines.
- A smooth sky can't use nearest-colour matching: dark blues land on the grey
  ramp and the gradient bands. The sky uses a hand-picked xterm ramp instead,
  with 4×4 ordered dithering between neighbouring steps.
- Colour codes are written only when they change, and every line ends with a
  full reset, so nothing leaks into the next line (the hero is about 12 KB).
- The hero is seeded and built once per instance, so every request and every
  recording shows the same picture.
- With `?plain` the hero is left out (it is made only of colours, so it would
  print as a wall of `▀`); the title and caption bands remain as plain text.

---

## 4. The animations, and why they only append

Every animated screen is a list of frames (`{ line, delayMs }`, defined in
`src/terminal/effects.ts`). `router.ts` sends them as a **stream**
(`ReadableStream`), waiting between lines. Measured frame delays (network time
comes on top):

| Response | Animation | Delay |
|---|---|---|
| `/` | none: the elimination screen must never be slow | 0 s |
| `/timeline` | axis drawn slowly, rooms cascade in | 1.4 s |
| `/exhibit/<id>` | retrieval log, hologram scanned in row by row | 1.5 s |
| `curl -d "id=…" /journal` | verify and ink log, the stamp comes down | 1.7 s |
| `curl -d "answer=…" /capsule/<year>` | fireworks (correct) or static (wrong) | 1.1 s / 0.6 s |
| `/capsule/2046` | the time jump below, then the signal clearing from noise | 5.6 s |
| `/spin` | the reel of years slowing down onto the drawn year, then the quiz | 2.9 s at most |
| `curl -d "answers=…" /spin/<year>` | scoring log, fireworks for a Master of Time | 2.1 s at most |

Tests keep each of the new ones under 2 s, the spin screens under 4 s and the capsule under 7 s, well
inside the 10 s limit. Error responses (400, 404, 503) are never animated.

`effects.ts` holds the shared effects: `logLine` (a boot-log step with a dotted
leader), `glitchLine`/`signalLines` (seeded noise, so a recorded copy is
identical on every run) and `fireworks` (three bursts drawn as one picture, so
the recorded copy shows it whole). Each screen file splits its lines into
parts (`exhibitParts`, `timelineParts`, `journalParts`, `answerBody`) and its
`…Frames` function gives each part its own pace; the final text is the screen
itself plus a few log lines.

**Why not fill a bar in place on one line?** Measured: curl writing to a
terminal holds a partial line until its newline arrives (a server sending
`A`, `B`, `C\n` 0.6 s apart showed all three together after 1.2 s). So every
frame is a whole line.

The tunnel has one row per year jumped (at least 8, at most 24 rows). On a
short jump several rows round to the same year: only the first shows it, the
others show a blank `║ ┈┈┈┈ ║` gauge, and the destination is kept for the
last row. So no year is printed twice and the tunnel always ends on the
destination.

The animation **never moves the cursor up**. The brief says the jury first
reads a *recorded copy* in which only colours are rendered. An animation that
redraws in place (cursor-up codes) would show up in that recording as dozens
of stacked frames. Ours only adds lines: live, it scrolls like a launch
tunnel; recorded, it reads top to bottom as a tunnel, then a final card.

```
  ▸ time drive spooling … 3 / 2 / 1
  ▸ ENGAGE
 ✦  ·      ░░░░░ ║ 2026 ║ ░░░░░    ·  ✦
   ·    ░░░░░░░░ ║ 2033 ║ ░░░░░░░░   .        ← walls widen, the year climbs
 ░░░░░░░░░░░░░░░ ║ 2046 ║ ░░░░░░░░░░░░░░░
                  ▀▀█ █▀█ █ █ █▀▀
                  █▀▀ █ █ ▀▀█ █▀█             ← big year
                  ▀▀▀ ▀▀▀   ▀ ▀▀▀
 ╭─ 2046 · THE MUSEUM ───────────────╮      ← the exhibit you land on
```

The star field uses a seeded pseudo-random generator, so the recorded copy is
identical on every run. Its first draw is discarded: from a small seed it is
always tiny, which used to put a star in column 0 of every row. If a host buffers the stream, curl prints everything
at once after a few seconds, and the output is still correct.

---

## 5. Interaction: the shared crew journal

The "interaction" level requires an action that changes state and shows on
**both sides**.

```
 curl -d "id=higgs" SITE/journal          museum: "＋ ADD STORY TO JOURNAL"
            │                                        │ POST /api/journal {"id":"higgs"}
            ▼                                        ▼
        terminal/router.ts                    journal/journalApi.ts
            └──────────────┬─────────────────────────┘
                           ▼
                journal/journalStore.ts   ← the only module that touches storage
                           ▼
            Upstash Redis   HINCRBY chronicle:crew-journal higgs 1
                           ▲
            ┌──────────────┴─────────────────────────┐
  curl SITE/journal                  website re-reads GET /api/journal every 5 s
  "2012 higgs ████ 3 +1"             "📡 SHARED JOURNAL · added by the crew"
```

- **Why a database:** on Vercel each request can land on a different
  short-lived function instance, with its own memory and no writable disk. An
  in-memory counter would differ from one request to the next. Redis is the
  one place every instance shares.
- **Why Upstash over REST:** the store sends commands as JSON with plain
  `fetch` (`["HINCRBY", key, id, 1]`, `["HGETALL", key]`), so **no new npm
  dependency**.
- **What is stored:** exhibit ids and counters only
  (`chronicle:crew-journal`), and capsule years with how often the crew solved
  their challenge (`chronicle:crew-challenges`). No traveller names, no
  personal data.
- **Capsule challenges:** the question is seeded by the year, so the one
  `GET /capsule/<year>` shows is the one `POST` checks. Only a correct answer
  writes (`HINCRBY chronicle:crew-challenges 2046 1`). `/profile` scores each
  solved year once, with the web's own rules (`scoring.ts`).
- **Validation:** an id (or a year) must match an exhibit in `timelineEvents.ts`,
  otherwise you get a 400 and nothing is written. That keeps arbitrary keys out
  of Redis.
- **Web side:** `src/game/state/progress.tsx` posts each story the traveller
  adds and polls `GET /api/journal` (`{ counts, wins }`) every 5 s. Production
  keeps counts only, so the first read is a baseline and any count that rises
  afterwards (`newlyCollected` in `journalClient.ts`) is someone else's
  collection: it joins the traveller's journal and `App.tsx` shows the
  "SHARED JOURNAL · added by the crew" notice. The local archive server
  (`server/api.mjs`) answers named entries instead, and those keep their name.
  The same poll gives the pages the crew record: `/exhibit/<id>` shows
  "collected by N travellers" and `/capsule/<year>` "solved by the crew N×",
  as their curl screens do. The web capsule asks the same year-seeded question
  as curl. The web `/journal` page prints the collect command with the
  site's own address (`?lang=en` added in English), so a visitor of the website
  can find the terminal side.

### Which store is used (`storeFromEnv`)

| Environment | Store |
|---|---|
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) set | Upstash Redis |
| On Vercel (`VERCEL=1`) with no credentials | "unconfigured": journal calls are refused with a clear error |
| Locally, no credentials | in-memory (for `npm run terminal` and `npm test`) |

We never fall back to memory on Vercel, because that would show different
counts on every request.

### What happens when something fails

| Failure | What happens | Why |
|---|---|---|
| Journal **read** fails | The screen still renders, with "journal unreachable" | The rest of the archive doesn't need the journal |
| Journal **write** fails | 503, "nothing was saved", **no stamp** | Never show a stamp for a collection that didn't happen |
| Saving a correct capsule answer fails | 503, "your answer was not saved", **no ✓** | Never show a win the crew record doesn't hold |
| Web API unreachable (plain `vite` dev, offline) | The museum keeps working on its local journal | The web app must not depend on the terminal backend |
| Terminal code throws or fails to load | Browsers still get the site; curl gets a 500 with the error message | A broken terminal must never take the website down |
| Redis slow | Each call times out after 3 s | Keeps every answer under the 10 s rule |

---

## 6. Vercel: what bit us and how it was fixed

The project is a **Vite** app, not Next.js. Vercel Routing Middleware works
for any framework, with three gotchas:

1. **`vercel.json` rewrites can't do this.** Static files win over rewrites, so
   `/` would always serve `index.html`. Middleware runs before static files.
2. **Return an explicit "continue".** Returning nothing from the middleware
   gave `500 MIDDLEWARE_INVOCATION_FAILED` on every page. The fix returns what
   `next()` from `@vercel/functions` returns, an empty response with
   `x-middleware-next: 1`, without adding the package:
   ```ts
   const continueToSite = () => new Response(null, { headers: { 'x-middleware-next': '1' } });
   ```
3. **Vercel compiles the middleware file by file and doesn't bundle it.** A
   local `vercel build` showed that the compiled output kept
   `import './ansi.ts'`, but only `.js` files are deployed. Two changes fixed it:
   - `tsconfig.json`: `"rewriteRelativeImportExtensions": true`, so emitted
     imports point at `.js`;
   - `package.json`: `"type": "module"`, so the compiled ES modules load as
     ES modules. Because of that, `log.js` (CommonJS) was renamed `log.cjs`.

The middleware also loads the terminal code with a dynamic `import()` inside a
`try`, so a load failure can't hide the website from browsers.

**Two traps to remember:**
- Give the jury the **production domain**. Preview URLs with Deployment
  Protection answer curl with a login page.
- Environment variables only reach **new** deployments. After connecting
  Upstash, redeploy.

---

## 7. Running and testing locally

```sh
npm run terminal      # middleware.ts behind a local Node server on 127.0.0.1:3000
curl localhost:3000
curl -d "id=higgs" localhost:3000/journal

npm run dev-nolog     # website on :8080; /api is proxied to :3000 (vite/config.dev.mjs)
npm test              # 18 tests, node:test, no extra dependency
```

`scripts/serve-terminal.ts` turns Node HTTP requests into web `Request`
objects and passes them to the **same** `middleware.ts` Vercel runs. With both
servers up, a story collected with curl shows up in the browser museum, and the
other way round.

### What the tests guarantee (`tests/`)

| Test | Challenge rule it protects |
|---|---|
| every screen ≤ 80 visible columns, `text/plain; charset=utf-8` (checked with a long Vercel hostname), in French and in English, like every layout test below | 80 columns, UTF-8 |
| the jury's plain command gets French; `?lang=en` gets English; each home links to the other; in English every printed link keeps `?lang=en` and a URL with `&` is quoted | French default, English option |
| exhibits, eras, rarity, galleries, the timeline, the capsule, errors and the profile read in French by default; a capsule answer may be its French or English name | translated content |
| `/` has no HTML tags, the purpose in exactly three lines, and every command as a full link | elimination level |
| every printed `curl` command is a full `https://` link; no screen has a `<placeholder>` | pasteable commands |
| a curl POST shows in `GET /api/journal`, a web POST shows in `curl /journal` | interaction visible on both sides |
| unknown id → 400 and no write; collecting by year works | clean interaction |
| store down → writes 503 with no stamp, reads still render | failure behaviour |
| `?plain` has no ANSI codes | readability |
| capsule total delay < 7 s; timeline, exhibit, collect and answer animations ≤ 2 s; the home screen not animated at all | 10 s limit, a fast elimination screen |
| no response contains a cursor-move, clear or carriage-return code, and each stays within 80 columns once streamed | readable recorded copy |
| the retrieval log comes before the exhibit, the inking log before the stamp, fireworks before a correct verdict, static on a wrong one, noise only before the 2046 finale | the animations themselves |
| the tunnel shows each year once and ends on the destination; the star field has no fixed first column | animation regressions |
| `?plain` exhibit shows `☆` for empty stars | meaning without colour |
| every screen ends with the route bar, and all but the capsule start with the status bar | consistent journey |
| `/spin` lands on a year in range and asks its five questions; every one of the 41 years, in both languages, shows the web quiz within 80 columns, asked and answered; scoring and ranks follow the web; malformed answers are a 400, years off the wheel a 404, and playing writes nothing; both spin animations stay under 4 s | same content as the web |
| the timeline has the three era rooms and ◆ rarity in `?plain`; an exhibit names its era, rarity and gallery | same content as the web |
| the capsule shows records and a challenge; only 2046 shows the finale | same content as the web |
| an exhibit shows its era years and material, its landmark badge, its highlights and a museum character's line; the timeline marks landmarks and the `2024–26` span; the 2046 finale has the museum's text and the crew count (none when the journal is down); Doc Agent's app link fits one copyable line | parity with the web museum |
| `GET /api/journal` returns `{ counts, wins }`; the web client reads both API shapes and spots collections made elsewhere; the web capsule asks curl's question | interaction visible on both sides |
| a wrong answer writes nothing; a correct one is saved, shows on the capsule and scores on `/profile`; a non-choice is a 400; a store outage fails closed | interaction, failure behaviour |
| the home hero is 15 rows of pixel art that reset their colours, and is left out with `?plain` | flair stays readable |
| on Vercel without credentials, the journal refuses instead of faking state | shared state is real |
| browser → `x-middleware-next: 1`, assets pass through, curl → terminal | regression for the 500 |
| `/capsule/2046` and `/profile` answer through the middleware | every import has a `.ts` extension (Vercel runs it unbundled) |

---

## 8. File map

| File | Role |
|---|---|
| `middleware.ts` | Vercel entry. Loads the handler inside a `try`; browsers always continue |
| `src/server/requestHandler.ts` | Per request: JSON API, terminal, or static site |
| `src/terminal/router.ts` | Client detection, URL → screen, POST handling, streaming |
| `src/terminal/ansi.ts` | 80-column layout and colour helpers (pure) |
| `src/terminal/bigText.ts` | 3-row block font for the logo and years |
| `src/terminal/pixelArt.ts` | Half-block pixel renderer and the home hero (pure) |
| `src/terminal/screens.ts` | Home, timeline, 404, command list |
| `src/terminal/exhibitScreen.ts`, `exhibitArt.ts` | Exhibit page and one ASCII drawing per category |
| `src/terminal/journalScreen.ts` | Journal, ARCHIVED stamp, bars |
| `src/terminal/text.ts` | `Lang`, `?lang=en`, the terminal's FR/EN labels, and access to the website's translations (`src/i18n`) |
| `src/terminal/effects.ts` | `Frame`, `reveal`, and the shared effects: log lines, seeded glitch, fireworks (pure) |
| `src/terminal/capsule.ts` | Append-only time-jump animation, records, capsule challenge and its animated answer screen |
| `src/terminal/profileScreen.ts` | The crew profile |
| `src/terminal/spinScreen.ts` | Lucky Time Spin: the reel, a year's five questions and the scored time report |
| `src/game/state/scoring.ts` | Points, ranks and the score, shared with the web profile |
| `src/journal/journalStore.ts` | Storage adapter: Upstash REST, memory, unconfigured |
| `src/journal/journalApi.ts` | `GET/POST /api/journal` for the web |
| `src/journal/journalClient.ts` | Browser client for that API |
| `src/game/data/exhibitLookup.ts` | Find an exhibit by id or year; the exhibit a jump lands on; its gallery (index) |
| `scripts/serve-terminal.ts` | Local stand-in for Vercel |
| `tests/*.test.ts` | Checks above |

## 9. How it maps to the scoring

| Level | Points | Where |
|---|---|---|
| Home (elimination) | — | `/`: app name, 3-line pitch, command list, no HTML; in French by default (the challenge language), English with `?lang=en` |
| Journey | 6 | `/timeline`, `/exhibit/<id or year>`, `/journal`, `/capsule/<year>`, `/spin`, `/profile`, real content from `timelineEvents.ts` |
| Interaction | 6 | `curl -d "id=…" /journal` ↔ museum "Add story to journal", one shared Redis journal; `curl -d "answer=…" /capsule/<year>` saves to the shared crew record that `/profile` scores |
| Flair | 6 | dashboard layout (status bar, numbered panels, route bar, highlighted rows, braille sparkline, gradient bars), gradient block logo, category ASCII art, colour roles, timeline axis, ARCHIVED stamp, bars, streamed time-jump tunnel, plus streamed effects on every action: retrieval log, departures-board timeline, stamp drop, fireworks, glitch signal |
| Link to the national theme | 2 | the terminal *is* the museum of human achievement 2006 ↔ 2046: same exhibits, sources, imagined futures |
