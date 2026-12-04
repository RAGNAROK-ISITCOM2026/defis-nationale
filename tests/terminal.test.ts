import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeTerminal, wantsTerminal } from '../src/terminal/router.ts';
import { routeJournalApi } from '../src/journal/journalApi.ts';
import { JournalUnavailableError, createMemoryStore, storeFromEnv, type JournalStore } from '../src/journal/journalStore.ts';
import { SCREEN_WIDTH, stripAnsi, visibleWidth } from '../src/terminal/ansi.ts';
import { capsuleChallenge, capsuleFrames, challengeText } from '../src/terminal/capsule.ts';
import { TIMELINE_EVENTS } from '../src/game/data/timelineEvents.ts';
import { capsuleQuestion } from '../src/game/achievements/challenges.ts';
import { newlyCollected, parseCrewJournal } from '../src/journal/journalClient.ts';
import { QUIZZES } from '../src/game/spin/spin.ts';
import { parseAnswers, spinAnswerFrames, spinFrames } from '../src/terminal/spinScreen.ts';
import { totalDelay } from '../src/terminal/effects.ts';

// A realistic Vercel hostname, so width checks cover long copy-pastable commands.
const SITE = 'https://defis-nationale-2026.vercel.app';
const CURL_HEADERS = { 'user-agent': 'curl/8.5.0', accept: '*/*' };
const noSleep = async () => {};

const get = (path: string, store: JournalStore = createMemoryStore()) =>
    routeTerminal(new Request(SITE + path, { headers: CURL_HEADERS }), store, noSleep);

const post = (path: string, body: string, store: JournalStore) => routeTerminal(new Request(SITE + path, {
    method: 'POST', body, headers: { ...CURL_HEADERS, 'content-type': 'application/x-www-form-urlencoded' },
}), store, noSleep);

const brokenStore: JournalStore = {
    readCounts: async () => { throw new JournalUnavailableError('down'); },
    collect: async () => { throw new JournalUnavailableError('down'); },
    readWins: async () => { throw new JournalUnavailableError('down'); },
    recordWin: async () => { throw new JournalUnavailableError('down'); },
};

const SCREENS_FR = ['/', '/help', '/timeline', '/journal', '/profile', '/capsule/2046', '/capsule/2006', '/capsule/2030', '/spin', '/spin/2039', '/nowhere',
    ...TIMELINE_EVENTS.map(event => `/exhibit/${event.id}`)];
/** The same screen in English: French is the default, ?lang=en switches. */
const en = (path: string) => `${path}${path.includes('?') ? '&' : '?'}lang=en`;
// Every layout rule holds in both languages.
const SCREENS = [...SCREENS_FR, ...SCREENS_FR.map(en)];

test('curl gets the terminal, browsers get the site', () => {
    assert.equal(wantsTerminal(new Headers(CURL_HEADERS)), true);
    assert.equal(wantsTerminal(new Headers({ accept: 'text/html,application/xhtml+xml,*/*;q=0.8' })), false);
});

test('every screen is UTF-8 plain text within 80 columns', async () => {
    for (const path of SCREENS) {
        const response = await get(path);
        assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8', path);
        const tooWide = (await response.text()).split('\n').filter(line => visibleWidth(line) > SCREEN_WIDTH);
        assert.deepEqual(tooWide.map(stripAnsi), [], `${path} has lines over ${SCREEN_WIDTH} columns`);
    }
});

test('the root names the app, has no HTML and lists the commands, in French by default and in English', async () => {
    const cases = [['/', /L’histoire s’écrit encore/, /²COMMANDES/, ''], [en('/'), /History is still happening/, /²COMMANDS/, '?lang=en']] as const;
    for (const [path, purpose, commands, suffix] of cases) {
        const text = stripAnsi(await (await get(path)).text());
        assert.doesNotMatch(text, /<[a-z!/]/i, path);
        assert.match(text, purpose, path);
        const mission = text.split('\n');
        const start = mission.findIndex(line => line.includes('MISSION'));
        assert.equal(mission.slice(start + 1).findIndex(line => line.startsWith('╰')), 3, `${path}: the purpose takes exactly three lines`);
        assert.match(mission[start + 5], commands, `${path}: the commands follow the purpose directly`);
        for (const route of ['/timeline', '/exhibit/higgs', '/journal', '/capsule/2046', '/spin', '/profile']) assert.ok(text.includes(`curl ${SITE}${route}${suffix}`), `${path} ${route}`);
    }
});

test('the jury\'s plain command gets French, and each language links to the other', async () => {
    const french = stripAnsi(await (await get('/')).text());
    assert.doesNotMatch(french, /History is|the whole timeline/);
    assert.ok(french.includes(`curl ${SITE}/?lang=en`));
    const english = stripAnsi(await (await get(en('/'))).text());
    assert.ok(english.includes(`curl ${SITE}/ `) && english.includes('en français'));
    assert.ok(english.includes(`curl "${SITE}/?plain&lang=en"`), 'a URL with & is quoted');
});

test('in English every printed link keeps ?lang=en, so following it stays in English', async () => {
    for (const path of SCREENS_FR.map(en)) {
        const text = stripAnsi(await (await get(path)).text());
        const urls = text.match(/https:\/\/[^\s"]+/g) ?? [];
        // The museum link, the "en français" switch and the exhibit sources are the only exceptions.
        const site = urls.filter(url => url.startsWith(SITE) && url !== SITE && url !== `${SITE}/`);
        for (const url of site) assert.match(url, /lang=en/, `${path}: ${url}`);
    }
});

test('a curl POST changes state that the web API then reads, and back', async () => {
    const store = createMemoryStore();
    assert.equal((await post('/journal', 'id=higgs', store)).status, 200);
    const api = await routeJournalApi(new Request(`${SITE}/api/journal`), store);
    assert.deepEqual(await api.json(), { counts: { higgs: 1 }, wins: {} });

    await routeJournalApi(new Request(`${SITE}/api/journal`, { method: 'POST', body: JSON.stringify({ id: 'mrna' }) }), store);
    const journal = stripAnsi(await (await get('/journal', store)).text());
    assert.match(journal, new RegExp(`2 / ${TIMELINE_EVENTS.length} histoires`));
});

test('exhibits can be collected by year as well as by id', async () => {
    const store = createMemoryStore();
    await post('/journal', 'id=2012', store);
    assert.deepEqual(await store.readCounts(), { higgs: 1 });
});

test('an unknown exhibit is refused and changes nothing', async () => {
    const store = createMemoryStore();
    assert.equal((await post('/journal', 'id=nope', store)).status, 400);
    assert.equal((await routeJournalApi(new Request(`${SITE}/api/journal`, { method: 'POST', body: '{"id":"nope"}' }), store)).status, 400);
    assert.deepEqual(await store.readCounts(), {});
});

test('a store outage fails closed for writes and open for reads', async () => {
    const write = await post('/journal', 'id=higgs', brokenStore);
    assert.equal(write.status, 503);
    assert.doesNotMatch(await write.text(), /ARCHIV/);
    const read = await get('/exhibit/higgs', brokenStore);
    assert.equal(read.status, 200);
    assert.match(stripAnsi(await read.text()), /injoignable/);
});

test('?plain removes every colour code', async () => {
    assert.doesNotMatch(await (await get('/?plain')).text(), /\x1b\[/);
});

test('the capsule animation ends well under the 10 second limit', () => {
    const totalMs = capsuleFrames({ host: 'x', origin: 'https://x', now: new Date(), isPlain: false, lang: 'fr' }, 2046).reduce((sum, frame) => sum + frame.delayMs, 0);
    assert.ok(totalMs < 7000, `animation takes ${totalMs} ms`);
});

test('on Vercel without storage credentials the journal refuses instead of faking state', async () => {
    const store = storeFromEnv({ VERCEL: '1' });
    await assert.rejects(store.readCounts(), JournalUnavailableError);
});

const CONTEXT = { host: 'x', origin: 'https://x', now: new Date(), isPlain: false, lang: 'fr' as const };
const tunnelRows = (year: number) => capsuleFrames(CONTEXT, year).map(frame => stripAnsi(frame.line)).filter(line => line.includes('║'));

test('the capsule tunnel shows each year once, even on a short jump', () => {
    for (const target of [2046, 2006, 2030]) {
        const years = tunnelRows(target).map(line => /║ (\d{4}) ║/.exec(line)?.[1]).filter(Boolean);
        assert.equal(new Set(years).size, years.length, `repeated year jumping to ${target}: ${years}`);
        assert.match(tunnelRows(target).at(-1) ?? '', new RegExp(`║ ${target} ║`), `last tunnel row jumping to ${target}`);
    }
});

test('the capsule star field has no fixed first column', () => {
    assert.ok(new Set(tunnelRows(2046).map(line => line[0])).size > 1);
});

test('exhibit stars keep their meaning without colour', async () => {
    const store = createMemoryStore();
    assert.match(await (await get('/exhibit/higgs?plain', store)).text(), /JOURNAL ☆{8} collecté par 0 voyageur/);
    await post('/journal', 'id=higgs', store);
    assert.match(await (await get('/exhibit/higgs?plain', store)).text(), /JOURNAL ★☆{7} collecté par 1 voyageur/);
    assert.match(await (await get('/exhibit/higgs?plain&lang=en', store)).text(), /JOURNAL ★☆{7} collected by 1 traveller/);
});

test('every printed curl command is a full https:// link, never a bare host or a placeholder', async () => {
    for (const path of SCREENS) {
        const text = stripAnsi(await (await get(path)).text());
        assert.doesNotMatch(text, /curl (-d "[^"]*" )?(?!https:\/\/)[a-z0-9.-]+\.[a-z]{2,}\//i, path);
        assert.doesNotMatch(text, /<[a-z][^>]*>/i, path);
    }
});

test('every screen ends with the route bar, and all but the capsule open with the status bar', async () => {
    for (const path of SCREENS) {
        const lines = stripAnsi(await (await get(path)).text()).split('\n').filter(line => line.trim());
        if (!path.startsWith('/capsule')) assert.match(lines[0], /◆ CHRONICLE ARCHIVE/, path);
        assert.match(lines.at(-1) ?? '', /\/timeline .*\/journal .*\/capsule .*\/spin .*\/profile$/, path);
    }
});

test('the timeline is grouped by era and shows rarity without colour', async () => {
    const text = await (await get('/timeline?plain&lang=en')).text();
    for (const era of ['EARLY DIGITAL AGE', 'THE CONNECTED PRESENT', 'FUTURE PROJECTION']) assert.match(text, new RegExp(era));
    assert.match(text, /2012 ● PHYSICS +✶ Higgs boson discovered at… ◆◆◆◆ higgs/);
    const french = await (await get('/timeline?plain')).text();
    for (const era of ['DÉBUTS DE L’ÈRE NUMÉRIQUE', 'LE PRÉSENT CONNECTÉ', 'PROJECTION DU FUTUR']) assert.match(french, new RegExp(era));
    assert.match(french, /2012 ● PHYSIQUE +✶ Découverte du boson de Hi… ◆◆◆◆ higgs/);
});

test('an exhibit names its era, rarity and gallery', async () => {
    const text = await (await get('/exhibit/higgs?plain&lang=en')).text();
    assert.match(text, /ERA EARLY DIGITAL AGE/);
    assert.match(text, /◆◆◆◆ LEGENDARY · changed how humanity lives/);
    assert.match(text, /GALLERY Digital Dawn gallery · first room/);
    const french = await (await get('/exhibit/higgs?plain')).text();
    assert.match(french, /ÈRE DÉBUTS DE L’ÈRE NUMÉRIQUE/);
    assert.match(french, /◆◆◆◆ LÉGENDAIRE · a changé la vie de l’humanité/);
    assert.match(french, /GALERIE L’Aube numérique · première salle/);
    assert.match(french, /Découverte du boson de Higgs au CERN/);
    assert.match(french, /« La pièce manquante du Modèle standard est trouvée. »/);
});

test('the capsule lists the year\'s records and its challenge; only 2046 is to be continued', async () => {
    const finale = await (await get('/capsule/2046?plain&lang=en')).text();
    assert.match(finale, /RECORDS · 2046/);
    assert.match(finale, /CAPSULE CHALLENGE · \+\d+/);
    assert.match(finale, /Chapter II · The Multiverse/);
    const middle = await (await get('/capsule/2035?plain&lang=en')).text();
    assert.match(middle, /nothing recorded in 2035 · the nearest records/);
    assert.doesNotMatch(middle, /Multiverse/);
    const french = await (await get('/capsule/2046?plain')).text();
    assert.match(french, /ARCHIVES · 2046/);
    assert.match(french, /DÉFI DE LA CAPSULE · \+\d+/);
    assert.match(french, /Chapitre II · Le Multivers/);
});

test('a correct capsule answer is saved to the shared crew record and scores on /profile', async () => {
    const store = createMemoryStore();
    const challenge = capsuleChallenge(2046);
    assert.ok(challenge);
    const wrong = challenge.options.findIndex(option => option !== challenge.answer) + 1;
    assert.match(stripAnsi(await (await post(en('/capsule/2046'), `answer=${wrong}`, store)).text()), /Not quite/);
    assert.deepEqual(await store.readWins(), {});

    const right = await post(en('/capsule/2046'), `answer=${encodeURIComponent(challenge.answer)}`, store);
    assert.match(stripAnsi(await right.text()), /CORRECT · \+\d+ for the crew/);
    assert.deepEqual(await store.readWins(), { 2046: 1 });
    assert.match(stripAnsi(await (await get(en('/capsule/2046'), store)).text()), /solved by the crew 1×/);
    assert.match(stripAnsi(await (await get('/capsule/2046', store)).text()), /réussi par l’équipage 1×/);

    await post('/journal', 'id=higgs', store);
    const profile = stripAnsi(await (await get(en('/profile'), store)).text());
    assert.match(profile, new RegExp(`${125 + challenge.points} pts`));
    assert.match(profile, /CHALLENGES 1/);
    assert.match(stripAnsi(await (await get('/profile', store)).text()), /DÉFIS 1/);
});

test('a capsule answer that is not a choice is refused and saves nothing', async () => {
    const store = createMemoryStore();
    assert.equal((await post('/capsule/2046', 'answer=9', store)).status, 400);
    assert.equal((await post('/capsule/2046', '', store)).status, 400);
    assert.deepEqual(await store.readWins(), {});
});

test('a correct answer during a store outage fails closed', async () => {
    const challenge = capsuleChallenge(2046);
    assert.ok(challenge);
    const response = await post('/capsule/2046', `answer=${encodeURIComponent(challenge.answer)}`, brokenStore);
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /CORRECT|BONNE RÉPONSE/);
    assert.match(stripAnsi(await (await get('/profile', brokenStore)).text()), /injoignable/);
});

test('the home hero is pixel art in colour and left out with ?plain', async () => {
    const coloured = (await (await get('/')).text()).split('\n');
    const heroRows = coloured.filter(line => stripAnsi(line) === '▀'.repeat(SCREEN_WIDTH));
    assert.equal(heroRows.length, 15);
    assert.ok(heroRows.every(line => line.endsWith('\x1b[0m')), 'each hero row resets its colours');
    assert.doesNotMatch(await (await get('/?plain')).text(), /▀{10}/);
});

/** Runs a request with a sleep that only adds up the animation time, and returns the text with that total. */
async function timed(request: Request, store: JournalStore): Promise<{ text: string; animationMs: number }> {
    let animationMs = 0;
    const response = await routeTerminal(request, store, async ms => { animationMs += ms; });
    return { text: await response.text(), animationMs };
}

const curlGet = (path: string) => new Request(SITE + path, { headers: CURL_HEADERS });
const curlPost = (path: string, body: string) => new Request(SITE + path, {
    method: 'POST', body, headers: { ...CURL_HEADERS, 'content-type': 'application/x-www-form-urlencoded' },
});

test('the new animations stay short; the home screen stays instant', async () => {
    const challenge = capsuleChallenge(2046);
    assert.ok(challenge);
    const wrong = challenge.options.findIndex(option => option !== challenge.answer) + 1;
    const budgets: [Request, number][] = [
        [curlGet('/'), 0],
        [curlGet('/exhibit/higgs'), 2000],
        [curlGet('/timeline'), 2000],
        [curlPost('/journal', 'id=higgs'), 2000],
        [curlPost('/capsule/2046', `answer=${encodeURIComponent(challenge.answer)}`), 2000],
        [curlPost('/capsule/2046', `answer=${wrong}`), 2000],
    ];
    for (const [request, budget] of budgets) {
        const { animationMs } = await timed(request, createMemoryStore());
        const label = `${request.method} ${new URL(request.url).pathname}`;
        assert.ok(animationMs <= budget, `${label} animates for ${animationMs} ms, over ${budget}`);
        if (budget) assert.ok(animationMs > 0, `${label} should animate`);
    }
});

test('animations only append lines, so a recorded copy reads cleanly', async () => {
    const challenge = capsuleChallenge(2046);
    assert.ok(challenge);
    const requests = [
        ...SCREENS.map(curlGet),
        curlPost('/journal', 'id=higgs'),
        curlPost('/capsule/2046', `answer=${encodeURIComponent(challenge.answer)}`),
        curlPost('/capsule/2046', 'answer=1'),
    ];
    for (const request of requests) {
        const { text } = await timed(request, createMemoryStore());
        // Only colour codes (ending in m) are allowed: no cursor moves, clears or carriage returns.
        assert.doesNotMatch(text, /\x1b\[[0-9;?]*[A-Za-ln-z]|\r/, new URL(request.url).pathname);
        const tooWide = text.split('\n').filter(line => visibleWidth(line) > SCREEN_WIDTH);
        assert.deepEqual(tooWide.map(stripAnsi), [], `${request.method} ${new URL(request.url).pathname}`);
    }
});

test('a collection is verified, then stamped; an exhibit is retrieved before it opens', async () => {
    const collect = stripAnsi((await timed(curlPost(en('/journal'), 'id=higgs'), createMemoryStore())).text);
    assert.ok(collect.indexOf('inking the archive stamp') < collect.indexOf('ARCHIVED'), 'the log comes before the stamp');
    const french = stripAnsi((await timed(curlPost('/journal', 'id=higgs'), createMemoryStore())).text);
    assert.ok(french.indexOf('encrage du tampon') < french.indexOf('ARCHIVÉ'), 'the French log comes before the stamp');
    const exhibit = stripAnsi((await timed(curlGet(en('/exhibit/higgs')), createMemoryStore())).text);
    assert.match(exhibit, /decrypting record 2012\/HIGGS ·+ ok/);
    assert.ok(exhibit.indexOf('projecting the hologram') < exhibit.indexOf('ERA EARLY DIGITAL AGE'));
});

test('fireworks greet a correct answer, static a wrong one, and 2046 clears from noise', async () => {
    const challenge = capsuleChallenge(2046);
    assert.ok(challenge);
    const wrong = challenge.options.findIndex(option => option !== challenge.answer) + 1;
    const right = stripAnsi((await timed(curlPost(en('/capsule/2046'), `answer=${encodeURIComponent(challenge.answer)}`), createMemoryStore())).text);
    assert.ok(right.indexOf('✺') < right.indexOf('CORRECT'), 'fireworks come before the verdict');
    assert.doesNotMatch(right, /[▓▒▚▞╳]/);
    const missed = stripAnsi((await timed(curlPost('/capsule/2046', `answer=${wrong}`), createMemoryStore())).text);
    assert.doesNotMatch(missed, /✺/);
    assert.match(missed, /[▓▒░▚▞█╳]/);
    const finale = stripAnsi((await timed(curlGet(en('/capsule/2046')), createMemoryStore())).text);
    // The tunnel already draws with ░, so look only between the challenge and the finale band.
    const beforeBand = finale.slice(finale.indexOf('CAPSULE CHALLENGE'), finale.indexOf('SIGNAL FROM ANOTHER DIMENSION'));
    assert.match(beforeBand, /[▓▒▚▞╳]/, 'noise before the signal clears');
    const middle = stripAnsi((await timed(curlGet(en('/capsule/2035')), createMemoryStore())).text);
    assert.doesNotMatch(middle.slice(middle.indexOf('CAPSULE CHALLENGE')), /[▓▒▚▞╳]/, 'only 2046 receives the signal');
});

test('a capsule answer may be its French or English name', async () => {
    const challenge = capsuleChallenge(2046);
    assert.ok(challenge);
    for (const lang of ['fr', 'en'] as const) {
        const store = createMemoryStore();
        const name = challengeText(challenge, lang).label(challenge.answer);
        const response = await post('/capsule/2046', `answer=${encodeURIComponent(name)}`, store);
        assert.equal(response.status, 200, `${lang}: ${name}`);
        assert.deepEqual(await store.readWins(), { 2046: 1 }, `${lang}: ${name}`);
    }
});

test('French error messages, English with ?lang=en', async () => {
    const store = createMemoryStore();
    assert.match(stripAnsi(await (await post('/journal', 'id=nope', store)).text()), /Aucune pièce nommée "nope"/);
    assert.match(stripAnsi(await (await post(en('/journal'), 'id=nope', store)).text()), /No exhibit called "nope"/);
    assert.match(stripAnsi(await (await post('/journal', 'id=higgs', brokenStore)).text()), /rien n’a été enregistré/);
});

// ── Parity with the web museum: what one side shows, the other shows too ──

test('the web API also returns the crew capsule record', async () => {
    const store = createMemoryStore();
    await store.recordWin(2012);
    const body = await (await routeJournalApi(new Request(`${SITE}/api/journal`), store)).json();
    assert.deepEqual(body, { counts: {}, wins: { 2012: 1 } });
    assert.deepEqual(parseCrewJournal(body), { counts: {}, wins: { 2012: 1 } });
});

test('the web reads both journal shapes and spots collections made elsewhere', () => {
    assert.deepEqual(parseCrewJournal({ counts: { higgs: 2 } }), { counts: { higgs: 2 }, wins: {} });
    // The local archive server lists named entries; those are handled apart.
    assert.equal(parseCrewJournal({ entries: [{ id: 'higgs', by: 'Ada', at: 1 }] }), null);
    assert.equal(parseCrewJournal(null), null);
    assert.deepEqual(newlyCollected({ higgs: 1, mrna: 2 }, { higgs: 2, mrna: 2, aws: 1 }), ['higgs', 'aws']);
    assert.deepEqual(newlyCollected({ higgs: 1 }, { higgs: 1 }), []);
});

test('the web capsule asks the same question as curl', () => {
    for (const year of [2006, 2012, 2030, 2035, 2046]) {
        const here = TIMELINE_EVENTS.filter(event => event.year === year);
        const nearest = here.length ? here : [...TIMELINE_EVENTS].sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year));
        assert.deepEqual(capsuleQuestion(nearest[0].year, year), capsuleChallenge(year), String(year));
    }
});

test('an exhibit shows its era years and material, as on the web card', async () => {
    const fr = stripAnsi(await (await get('/exhibit/higgs')).text());
    assert.match(fr, /2006–2020 · Archive de terminal/);
    const future = stripAnsi(await (await get(en('/exhibit/another-dimension'))).text());
    assert.match(future, /2027 and beyond · Holographic transmission/);
});

test('landmark exhibits carry their decade badge on the exhibit and the timeline', async () => {
    assert.match(stripAnsi(await (await get('/exhibit/higgs')).text()), /✶ 2010s REPÈRE/);
    assert.match(stripAnsi(await (await get(en('/exhibit/chatgpt'))).text()), /✶ 2020s LANDMARK/);
    assert.doesNotMatch(stripAnsi(await (await get('/exhibit/aws')).text()), /✶/);
    const timeline = stripAnsi(await (await get('/timeline')).text());
    const marked = timeline.split('\n').filter(line => /^│  20\d\d [●◌] .*✶/.test(line));
    assert.deepEqual(marked.map(line => /(higgs|chatgpt|quantum-advantage|water-energy|another-dimension)/.exec(line)?.[1]),
        ['higgs', 'chatgpt', 'quantum-advantage', 'water-energy', 'another-dimension']);
    assert.match(timeline, /✶ repère/);
});

test('a span of years is shown as the web shows it', async () => {
    assert.match(stripAnsi(await (await get('/timeline')).text()), /\(2024–26\) .* ai-agents/);
    assert.match(stripAnsi(await (await get('/exhibit/ai-agents')).text()), /PIÈCE · 2024–26/);
});

test('an exhibit lists its key capabilities, in each language', async () => {
    assert.match(stripAnsi(await (await get('/exhibit/doc-agent')).text()), /▸ Détecter les fautes d’orthographe et de grammaire\./);
    // Below the card only: the retrieval log above it also uses ▸.
    const below = async (path: string) => { const text = stripAnsi(await (await get(path)).text()); return text.slice(text.indexOf('╰')); };
    assert.match(await below(en('/exhibit/doc-agent')), /▸ \S/);
    assert.doesNotMatch(await below('/exhibit/higgs'), /▸ /);
});

test('every exhibit gives a voice to one of the museum characters', async () => {
    const names = /— (Ada|Yasmine|Omar|Lina|Karim), /;
    for (const event of TIMELINE_EVENTS) assert.match(stripAnsi(await (await get(`/exhibit/${event.id}`)).text()), names, event.id);
    assert.match(stripAnsi(await (await get(en('/exhibit/higgs'))).text()), /— (Yasmine|Ada), (history student|holographic guide)/i);
});

test('the 2046 finale tells the museum’s ending and the crew’s count', async () => {
    const store = createMemoryStore();
    await store.collect('higgs');
    await store.collect('mrna');
    const fr = stripAnsi(await (await get('/capsule/2046', store)).text());
    assert.match(fr, /L’archive a trouvé une porte/);
    assert.match(fr, new RegExp(`2 / ${TIMELINE_EVENTS.length} accomplissements retrouvés`));
    const en2046 = stripAnsi(await (await get(en('/capsule/2046'), store)).text());
    assert.match(en2046, /The archive has found a door/);
    // Without the journal the finale still plays, without a count.
    const down = stripAnsi(await (await get('/capsule/2046', brokenStore)).text());
    assert.match(down, /L’archive a trouvé une porte/);
    assert.doesNotMatch(down.slice(down.indexOf('SIGNAL VENU')), /accomplissements retrouvés/);
});

test('Doc Agent links to the app on one copyable line, as the web card does', async () => {
    const fr = stripAnsi(await (await get('/exhibit/doc-agent')).text());
    assert.match(fr, /SOURCE  Essayer Doc Agent https:\/\/docagent\.buildcom\.tn\/workspace\n/);
    assert.match(stripAnsi(await (await get(en('/exhibit/doc-agent'))).text()), /SOURCE  Try Doc Agent https:\/\/docagent\.buildcom\.tn\/workspace\n/);
});

// ── Lucky Time Spin, the web /spin game on curl ──

const rightAnswers = (year: number) => QUIZZES[year].questions.map(question => question.c + 1).join(',');

test('curl /spin spins the wheel and asks the five questions of the year it lands on', async () => {
    const text = stripAnsi(await (await get('/spin')).text());
    const year = Number(/ANNÉE SÉLECTIONNÉE · (\d{4})/.exec(text)?.[1]);
    assert.ok(year >= 2006 && year <= 2046, text.slice(0, 200));
    assert.match(text, /▼[\s\S]*▶ \d{4} ◀[\s\S]*▲/, 'the reel');
    for (let i = 1; i <= 5; i++) assert.match(text, new RegExp(`QUESTION ${i} / 5`));
    assert.ok(text.includes(`curl -d "answers=1,2,3,4,1" ${SITE}/spin/${year}`), 'the answer command names the drawn year');
});

test('every spin year shows the web quiz in each language, within 80 columns', async () => {
    for (let year = 2006; year <= 2046; year++) {
        const quiz = QUIZZES[year];
        for (const lang of ['fr', 'en'] as const) {
            const path = lang === 'en' ? en(`/spin/${year}`) : `/spin/${year}`;
            const text = stripAnsi(await (await get(path)).text());
            const question = quiz.questions[0].q;
            const words = (typeof question === 'string' ? question : question[lang === 'en' ? 0 : 1]).split(' ').slice(0, 3).join(' ');
            assert.ok(text.replace(/\s+/g, ' ').includes(words), `${path}: ${words}`);
            for (const line of text.split('\n')) assert.ok(visibleWidth(line) <= SCREEN_WIDTH, `${path}: ${line}`);
            const answered = stripAnsi(await (await post(path, `answers=${rightAnswers(year)}`, createMemoryStore())).text());
            for (const line of answered.split('\n')) assert.ok(visibleWidth(line) <= SCREEN_WIDTH, `POST ${path}: ${line}`);
        }
    }
});

test('a spin answer is scored with the web rules and ranks', async () => {
    const perfect = stripAnsi(await (await post('/spin/2012', `answers=${rightAnswers(2012)}`, createMemoryStore())).text());
    assert.match(perfect, /SCORE FINAL 50 \/ 50/);
    assert.match(perfect, /Maître du temps/);
    assert.match(perfect, /✺/, 'fireworks for a Master of Time');
    const wrong = QUIZZES[2030].questions.map(question => ((question.c + 1) % 4) + 1).join(' ');
    const missed = stripAnsi(await (await post(en('/spin/2030'), `answers=${wrong}`, createMemoryStore())).text());
    assert.match(missed, /FINAL SCORE 0 \/ 50/);
    assert.match(missed, /Rookie Archivist/);
    assert.match(missed, /The right answer:/);
    assert.match(missed, /WHY THIS YEAR MATTERS/);
    assert.doesNotMatch(missed, /✺/);
});

test('spin answers must be five numbers from 1 to 4, and the year must be on the wheel', async () => {
    assert.deepEqual(parseAnswers('2,1,4,3,1'), [1, 0, 3, 2, 0]);
    assert.deepEqual(parseAnswers('2 1 4 3 1'), [1, 0, 3, 2, 0]);
    assert.deepEqual(parseAnswers('21431'), [1, 0, 3, 2, 0]);
    for (const bad of ['', '1,2,3', '1,2,3,4,5', '1,2,3,4,1,2', 'a,b,c,d,e']) assert.equal(parseAnswers(bad), null, bad);
    const store = createMemoryStore();
    assert.equal((await post('/spin/2012', 'answers=9', store)).status, 400);
    assert.equal((await post('/spin', 'answers=1,1,1,1,1', store)).status, 404);
    assert.equal((await get('/spin/1999')).status, 404);
    assert.match(stripAnsi(await (await get(en('/spin/1999'))).text()), /only holds 2006 to 2046/);
    // Playing writes nothing to the crew record.
    await post('/spin/2012', `answers=${rightAnswers(2012)}`, store);
    assert.deepEqual([await store.readCounts(), await store.readWins()], [{}, {}]);
});

test('the spin animations stay well under the 10 second limit', () => {
    for (let year = 2006; year <= 2046; year++) {
        assert.ok(totalDelay(spinFrames(CONTEXT, year, true)) < 4000, `GET /spin landing on ${year}`);
        assert.ok(totalDelay(spinAnswerFrames(CONTEXT, year, QUIZZES[year].questions.map(q => q.c))) < 4000, `POST /spin/${year}`);
    }
});
