import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeTerminal, wantsTerminal } from '../src/terminal/router.ts';
import { routeJournalApi } from '../src/journal/journalApi.ts';
import { JournalUnavailableError, createMemoryStore, storeFromEnv, type JournalStore } from '../src/journal/journalStore.ts';
import { SCREEN_WIDTH, stripAnsi, visibleWidth } from '../src/terminal/ansi.ts';
import { capsuleChallenge, capsuleFrames } from '../src/terminal/capsule.ts';
import { TIMELINE_EVENTS } from '../src/game/data/timelineEvents.ts';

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

const SCREENS = ['/', '/help', '/timeline', '/journal', '/profile', '/capsule/2046', '/capsule/2006', '/capsule/2030', '/nowhere',
    ...TIMELINE_EVENTS.map(event => `/exhibit/${event.id}`)];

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

test('the root names the app, has no HTML and lists the commands', async () => {
    const text = stripAnsi(await (await get('/')).text());
    assert.doesNotMatch(text, /<[a-z!/]/i);
    assert.match(text, /History is still happening/);
    const mission = text.split('\n');
    const start = mission.findIndex(line => line.includes('MISSION'));
    assert.equal(mission.slice(start + 1).findIndex(line => line.startsWith('╰')), 3, 'the purpose takes exactly three lines');
    assert.match(mission[start + 5], /²COMMANDS/, 'the commands follow the purpose directly');
    for (const path of ['/timeline', '/exhibit/higgs', '/journal', '/capsule/2046', '/profile']) assert.ok(text.includes(`curl ${SITE}${path}`), path);
});

test('a curl POST changes state that the web API then reads, and back', async () => {
    const store = createMemoryStore();
    assert.equal((await post('/journal', 'id=higgs', store)).status, 200);
    const api = await routeJournalApi(new Request(`${SITE}/api/journal`), store);
    assert.deepEqual(await api.json(), { counts: { higgs: 1 } });

    await routeJournalApi(new Request(`${SITE}/api/journal`, { method: 'POST', body: JSON.stringify({ id: 'mrna' }) }), store);
    const journal = stripAnsi(await (await get('/journal', store)).text());
    assert.match(journal, new RegExp(`2 / ${TIMELINE_EVENTS.length} stories found`));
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
    assert.doesNotMatch(await write.text(), /ARCHIVED/);
    const read = await get('/exhibit/higgs', brokenStore);
    assert.equal(read.status, 200);
    assert.match(stripAnsi(await read.text()), /unreachable/);
});

test('?plain removes every colour code', async () => {
    assert.doesNotMatch(await (await get('/?plain')).text(), /\x1b\[/);
});

test('the capsule animation ends well under the 10 second limit', () => {
    const totalMs = capsuleFrames({ host: 'x', origin: 'https://x' }, 2046).reduce((sum, frame) => sum + frame.delayMs, 0);
    assert.ok(totalMs < 7000, `animation takes ${totalMs} ms`);
});

test('on Vercel without storage credentials the journal refuses instead of faking state', async () => {
    const store = storeFromEnv({ VERCEL: '1' });
    await assert.rejects(store.readCounts(), JournalUnavailableError);
});

const CONTEXT = { host: 'x', origin: 'https://x', now: new Date(), isPlain: false };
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
    assert.match(await (await get('/exhibit/higgs?plain', store)).text(), /JOURNAL ☆{8} collected by 0/);
    await post('/journal', 'id=higgs', store);
    assert.match(await (await get('/exhibit/higgs?plain', store)).text(), /JOURNAL ★☆{7} collected by 1/);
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
        assert.match(lines.at(-1) ?? '', /\/timeline .*\/journal .*\/capsule\/2046 .*\/profile$/, path);
    }
});

test('the timeline is grouped by era and shows rarity without colour', async () => {
    const text = await (await get('/timeline?plain')).text();
    for (const era of ['EARLY DIGITAL AGE', 'THE CONNECTED PRESENT', 'FUTURE PROJECTION']) assert.match(text, new RegExp(era));
    assert.match(text, /2012 ● PHYSICS +Higgs boson discovered at C… ◆◆◆◆ higgs/);
});

test('an exhibit names its era, rarity and gallery', async () => {
    const text = await (await get('/exhibit/higgs?plain')).text();
    assert.match(text, /ERA EARLY DIGITAL AGE/);
    assert.match(text, /◆◆◆◆ LEGENDARY · changed how humanity lives/);
    assert.match(text, /GALLERY Digital Dawn gallery · first room/);
});

test('the capsule lists the year\'s records and its challenge; only 2046 is to be continued', async () => {
    const finale = await (await get('/capsule/2046?plain')).text();
    assert.match(finale, /RECORDS · 2046/);
    assert.match(finale, /CAPSULE CHALLENGE · \+\d+/);
    assert.match(finale, /Chapter II · The Multiverse/);
    const middle = await (await get('/capsule/2035?plain')).text();
    assert.match(middle, /nothing recorded in 2035 · the nearest records/);
    assert.doesNotMatch(middle, /Multiverse/);
});

test('a correct capsule answer is saved to the shared crew record and scores on /profile', async () => {
    const store = createMemoryStore();
    const challenge = capsuleChallenge(2046);
    assert.ok(challenge);
    const wrong = challenge.options.findIndex(option => option !== challenge.answer) + 1;
    assert.match(stripAnsi(await (await post('/capsule/2046', `answer=${wrong}`, store)).text()), /Not quite/);
    assert.deepEqual(await store.readWins(), {});

    const right = await post('/capsule/2046', `answer=${encodeURIComponent(challenge.answer)}`, store);
    assert.match(stripAnsi(await right.text()), /CORRECT · \+\d+ for the crew/);
    assert.deepEqual(await store.readWins(), { 2046: 1 });
    assert.match(stripAnsi(await (await get('/capsule/2046', store)).text()), /solved by the crew 1×/);

    await post('/journal', 'id=higgs', store);
    const profile = stripAnsi(await (await get('/profile', store)).text());
    assert.match(profile, new RegExp(`${125 + challenge.points} pts`));
    assert.match(profile, /CHALLENGES 1/);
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
    assert.doesNotMatch(await response.text(), /CORRECT/);
    assert.match(stripAnsi(await (await get('/profile', brokenStore)).text()), /unreachable/);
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
    const collect = stripAnsi((await timed(curlPost('/journal', 'id=higgs'), createMemoryStore())).text);
    assert.ok(collect.indexOf('inking the archive stamp') < collect.indexOf('ARCHIVED'), 'the log comes before the stamp');
    const exhibit = stripAnsi((await timed(curlGet('/exhibit/higgs'), createMemoryStore())).text);
    assert.match(exhibit, /decrypting record 2012\/HIGGS ·+ ok/);
    assert.ok(exhibit.indexOf('projecting the hologram') < exhibit.indexOf('ERA EARLY DIGITAL AGE'));
});

test('fireworks greet a correct answer, static a wrong one, and 2046 clears from noise', async () => {
    const challenge = capsuleChallenge(2046);
    assert.ok(challenge);
    const wrong = challenge.options.findIndex(option => option !== challenge.answer) + 1;
    const right = stripAnsi((await timed(curlPost('/capsule/2046', `answer=${encodeURIComponent(challenge.answer)}`), createMemoryStore())).text);
    assert.ok(right.indexOf('✺') < right.indexOf('CORRECT'), 'fireworks come before the verdict');
    assert.doesNotMatch(right, /[▓▒▚▞╳]/);
    const missed = stripAnsi((await timed(curlPost('/capsule/2046', `answer=${wrong}`), createMemoryStore())).text);
    assert.doesNotMatch(missed, /✺/);
    assert.match(missed, /[▓▒░▚▞█╳]/);
    const finale = stripAnsi((await timed(curlGet('/capsule/2046'), createMemoryStore())).text);
    // The tunnel already draws with ░, so look only between the challenge and the finale band.
    const beforeBand = finale.slice(finale.indexOf('CAPSULE CHALLENGE'), finale.indexOf('SIGNAL FROM ANOTHER DIMENSION'));
    assert.match(beforeBand, /[▓▒▚▞╳]/, 'noise before the signal clears');
    const middle = stripAnsi((await timed(curlGet('/capsule/2035'), createMemoryStore())).text);
    assert.doesNotMatch(middle.slice(middle.indexOf('CAPSULE CHALLENGE')), /[▓▒▚▞╳]/, 'only 2046 receives the signal');
});
