# Chronicle Archive

An interactive museum expedition through real and imagined history, from 2006 to 2046. The opening experience introduces the mission, collects a traveller name and a local access phrase, then sends them straight into the time capsule. Paris 2026 is the starting coordinate; the traveller chooses a destination year before the animated jump.

## Start here

```sh
npm install
npm run dev-nolog


```


## Terminal version (curl)

The same URL serves two clients. Browsers get the React site; `curl` gets the archive as 80-column UTF-8 text with ANSI colours. `middleware.ts` (Vercel Routing Middleware) runs before static files: a request whose `Accept` header lacks `text/html` is answered by `src/terminal/router.ts`, everything else continues to the built site.

| Command | Screen |
| --- | --- |
| `curl -sL SITE` | Home: name, pitch, command list |
| `curl SITE/timeline` | All exhibits on one timeline |
| `curl SITE/exhibit/higgs` | One exhibit (id or year, e.g. `/exhibit/2012`) |
| `curl SITE/journal` | The crew's shared journal |
| `curl -d "id=higgs" SITE/journal` | Collect a story (changes state) |
| `curl SITE/capsule/2046` | Time-jump animation, ~5 s, append-only so recordings stay readable |
| `curl SITE/spin` | Lucky Time Spin: the wheel picks a year, five questions about it |
| `curl -d "answers=2,1,4,3,1" SITE/spin/2017` | Your score, rank and every explanation |
| `curl SITE/profile` | The crew's score and rank |

Add `?plain` to any screen to strip colours.

**Shared journal.** A collection made with curl and one made with "Add story to journal" in the 3D museum land in the same store, through `src/journal/journalStore.ts`. The web reads it via `GET/POST /api/journal` (also answered by the middleware) and refreshes every 5 s, so a curl collection shows up on the website as a "shared journal" notice. Only exhibit ids and counters are stored, never names.

**Try it locally:**

```sh
npm run terminal      # curl localhost:3000  (in-memory journal)
npm run dev-nolog     # website on :8080, /api is proxied to :3000
npm test              # 80 columns, no HTML at /, both-sides state, timings
```

**Deploying on Vercel:** connect an Upstash Redis database to the project (Vercel → Storage / Marketplace). It injects `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`); see `.env.example`. Without them, every screen still works, but journal reads report "unreachable" and writes answer 503. Give the jury the production domain: Deployment Protection on preview URLs answers curl with a login page.

## Project map

| Path | What lives here |
| --- | --- |
| `src/App.tsx` | Mission briefing, access form, field pass, and traveller identity state |
| `src/PhaserGame.tsx` | React-to-Phaser lifecycle bridge |
| `src/game/main.ts` | Phaser game configuration and scene registration |
| `src/game/EventBus.ts` | Small event bridge for scene readiness |
| `src/game/scenes/` | Phaser scenes; `JourneyPrelude.ts` draws the mission backdrop and `CapsuleCabin.ts` builds the cockpit and travel animation |
| `src/game/components/MuseumExperience.tsx` | Three.js walkable museum, exhibit interactions, arrow-key movement, and live floor map |
| `src/game/data/timelineEvents.ts` | Sourced historical memories and clearly labeled imagined future milestones |
| `middleware.ts` | Vercel entry: loads `src/server/requestHandler.ts`; browsers always fall through to the site, even if that load fails |
| `src/server/` | Decides per request: JSON journal API, terminal screen, or static site |
| `src/terminal/` | 80-column screens, ANSI layout helpers, capsule animation, router |
| `src/journal/` | Shared crew journal: store adapter (Upstash / memory), JSON API, browser client |
| `scripts/serve-terminal.ts` | Local stand-in for Vercel, for trying the terminal with real curl |
| `tests/` | `node:test` checks for the terminal version |
| `public/style.css` | Interface layout, type, responsive rules, and motion preferences |
| `public/assets/` | Static images, audio, and other game assets as the project grows |
| `index.html` | Browser metadata and React mount point |

React handles the mission, traveller access, destination-year selector, exhibit details, and field journal. Phaser draws the opening observatory and capsule. Three.js renders the walkable gallery with exhibit panels, vitrines, lighting, room dividers, and the mini-map. Use ↑/↓ to walk, ←/→ to turn, and F or Enter near an exhibit to inspect it. Shift moves faster; on small screens, use the on-screen arrows. Documented history entries link to sources, while future chapters are labeled as imagined. The access phrase is a prototype field and stays local; the traveller name is kept in `sessionStorage` for the tab session.

## Next useful folders

As the expedition grows, keep story data in `src/game/data/`, reusable interface pieces in `src/game/components/`, and Phaser scene-specific systems beside their scenes. Keep each journey chapter focused on one interaction.
