import { TIMELINE_EVENTS } from '../game/data/timelineEvents.ts';
import { findExhibit } from '../game/data/exhibitLookup.ts';
import { JournalUnavailableError, type CrewCounts, type JournalStore } from '../journal/journalStore.ts';
import { stripAnsi, tone, wrap } from './ansi.ts';
import { MAX_YEAR, answerFrames, capsuleChallenge, capsuleFrames, challengeText, clampYear, pickedOption } from './capsule.ts';
import type { Frame } from './effects.ts';
import { exhibitFrames } from './exhibitScreen.ts';
import { collectFrames, journalScreen } from './journalScreen.ts';
import { profileScreen } from './profileScreen.ts';
import { badAnswersLines, noSuchYearLines, parseAnswers, spinAnswerFrames, spinFrames, spinYear } from './spinScreen.ts';
import { randomYear } from '../game/spin/spin.ts';
import { curlHint, homeScreen, notFoundScreen, timelineFrames, type ScreenContext } from './screens.ts';
import { TEXT, langFrom } from './text.ts';

/**
 * Browsers always list text/html in Accept; curl, wget and HTTPie do not. This
 * is the content negotiation the challenge brief asks for, and it keeps link
 * previews and crawlers (which ask for HTML) on the normal site.
 */
export function wantsTerminal(headers: Headers): boolean {
    return !(headers.get('accept') ?? '').includes('text/html');
}

type Rendering = { status: number; lines: string[] } | { status: number; frames: Frame[] };
export type Sleep = (ms: number) => Promise<void>;

const defaultSleep: Sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const TEXT_HEADERS = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Accept' };

/**
 * Failure direction for journal READS (stories and capsule wins): OPEN. A screen
 * that shows them still renders, with a note that the journal is unreachable,
 * because the rest of the archive does not depend on it.
 */
async function readOrNull(read: () => Promise<CrewCounts>): Promise<CrewCounts | null> {
    try {
        return await read();
    } catch (error) {
        if (!(error instanceof JournalUnavailableError)) throw error;
        // Logged so a production outage can be diagnosed; the message never holds the token.
        console.error(error.message);
        return null;
    }
}

const readCountsOrNull = (store: JournalStore) => readOrNull(() => store.readCounts());
const readWinsOrNull = (store: JournalStore) => readOrNull(() => store.readWins());

async function renderGet(screen: string, argument: string, context: ScreenContext, store: JournalStore): Promise<Rendering> {
    if (screen === '' || screen === 'help') return { status: 200, lines: homeScreen(context) };
    if (screen === 'timeline') return { status: 200, frames: timelineFrames(context, await readCountsOrNull(store)) };
    if (screen === 'journal') return { status: 200, lines: journalScreen(context, { counts: await readCountsOrNull(store) }) };
    if (screen === 'capsule') {
        const year = Number(argument) || MAX_YEAR;
        // Stories are only shown by the 2046 finale, so other years skip that read.
        const [wins, counts] = await Promise.all([readWinsOrNull(store), clampYear(year) === MAX_YEAR ? readCountsOrNull(store) : undefined]);
        return { status: 200, frames: capsuleFrames(context, year, { wins, counts }) };
    }
    if (screen === 'spin') return renderSpin(argument, context);
    if (screen === 'profile') {
        const [counts, wins] = await Promise.all([readCountsOrNull(store), readWinsOrNull(store)]);
        return { status: 200, lines: profileScreen(context, { counts, wins }) };
    }
    const event = screen === 'exhibit' ? findExhibit(argument) : undefined;
    if (!event) return { status: 404, lines: notFoundScreen(context, `/${[screen, argument].filter(Boolean).join('/')}`) };
    const counts = await readCountsOrNull(store);
    return { status: 200, frames: exhibitFrames(context, { event, counts }) };
}

function unknownExhibit(token: string, context: ScreenContext): Rendering {
    const ids = TIMELINE_EVENTS.map(event => event.id).join('  ');
    return { status: 400, lines: [
        '',
        `  ${tone.red('✕')} ${TEXT[context.lang].errors.noExhibit(tone.amber(`"${token.slice(0, 40)}"`))}`,
        ...wrap(ids, 74).map(line => `  ${tone.dim(line)}`),
        '',
    ] };
}

/** A form field from the -d body, or from the query string as a fallback. */
async function formField(request: Request, name: string): Promise<string> {
    const form = new URLSearchParams(await request.text());
    return form.get(name) ?? new URL(request.url).searchParams.get(name) ?? '';
}

const unsaved = (what: string, context: ScreenContext): Rendering =>
    ({ status: 503, lines: ['', `  ${tone.red('✕')} ${TEXT[context.lang].errors.unsaved(what)}`, ''] });

function unknownAnswer(year: number, answer: string, context: ScreenContext): Rendering {
    const t = TEXT[context.lang].errors;
    const challenge = capsuleChallenge(year);
    const label = challenge ? challengeText(challenge, context.lang).label : (option: string) => option;
    const choices = challenge ? challenge.options.map((option, i) => `  ${tone.gold(String(i + 1))} ${tone.faint('▸')} ${label(option).slice(0, 70)}`) : [];
    return { status: 400, lines: [
        '',
        `  ${tone.red('✕')} ${answer ? t.notAChoice(tone.amber(`"${answer.slice(0, 30)}"`)) : t.sendAnswer} ${t.pickNumber}`,
        ...choices,
        // Not indented: with ?lang=en and a long host, two leading spaces would pass 80 columns.
        curlHint(context, `/capsule/${year}`, 'answer=1'),
        '',
    ] };
}

/**
 * A capsule answer. Failure direction for saving a correct one: CLOSED, like
 * journal writes: if the store cannot save it, the traveller gets a 503 rather
 * than a ✓ the crew record does not hold. A wrong answer writes nothing.
 */
async function renderAnswer(argument: string, request: Request, context: ScreenContext, store: JournalStore): Promise<Rendering> {
    const year = clampYear(Number(argument) || MAX_YEAR);
    const challenge = capsuleChallenge(year);
    const answer = await formField(request, 'answer');
    const picked = challenge && pickedOption(challenge, answer);
    if (!challenge || !picked) return unknownAnswer(year, answer, context);
    if (picked !== challenge.answer) return { status: 200, frames: answerFrames(context, { year, challenge, picked, solvedCount: null }) };
    try {
        const solvedCount = await store.recordWin(year);
        return { status: 200, frames: answerFrames(context, { year, challenge, picked, solvedCount }) };
    } catch (error) {
        if (!(error instanceof JournalUnavailableError)) throw error;
        console.error(error.message);
        return unsaved(TEXT[context.lang].errors.answerNotSaved, context);
    }
}

/**
 * Failure direction for journal WRITES: CLOSED. If the store cannot save, the
 * traveller gets a 503 and is told nothing was recorded; we never print a
 * stamp for a collection that did not happen.
 */
/** GET /spin draws a year and spins the wheel; GET /spin/<year> opens that year directly. */
function renderSpin(argument: string, context: ScreenContext): Rendering {
    if (!argument) return { status: 200, frames: spinFrames(context, randomYear(), true) };
    const year = spinYear(argument);
    return year ? { status: 200, frames: spinFrames(context, year, false) } : { status: 404, lines: noSuchYearLines(context, argument) };
}

/** POST /spin/<year>: scores the five answers. Nothing is stored, so there is no failure direction to choose. */
async function renderSpinAnswers(argument: string, request: Request, context: ScreenContext): Promise<Rendering> {
    const year = spinYear(argument);
    if (!year) return { status: 404, lines: noSuchYearLines(context, argument) };
    const raw = await formField(request, 'answers');
    const picks = parseAnswers(raw);
    return picks ? { status: 200, frames: spinAnswerFrames(context, year, picks) } : { status: 400, lines: badAnswersLines(context, year, raw) };
}

async function renderPost(screen: string, argument: string, request: Request, context: ScreenContext, store: JournalStore): Promise<Rendering> {
    if (screen === 'capsule') return renderAnswer(argument, request, context, store);
    if (screen === 'spin') return renderSpinAnswers(argument, request, context);
    if (screen !== 'journal') {
        return { status: 405, lines: ['', `  ${tone.red('✕')} ${TEXT[context.lang].errors.onlyPost}`, `  ${curlHint(context, '/journal', 'id=higgs')}`, ''] };
    }
    const token = await formField(request, 'id');
    const event = findExhibit(token);
    if (!event) return unknownExhibit(token, context);
    try {
        const count = await store.collect(event.id);
        const counts = await readCountsOrNull(store);
        return { status: 200, frames: collectFrames(context, { counts, collected: { event, count, at: new Date() } }) };
    } catch (error) {
        if (!(error instanceof JournalUnavailableError)) throw error;
        console.error(error.message);
        return unsaved(TEXT[context.lang].errors.nothingSaved, context);
    }
}

function respond(rendering: Rendering, isPlain: boolean, sleep: Sleep): Response {
    const finish = (line: string) => `${isPlain ? stripAnsi(line) : line}\n`;
    if ('lines' in rendering) return new Response(rendering.lines.map(finish).join(''), { status: rendering.status, headers: TEXT_HEADERS });
    const encoder = new TextEncoder();
    const frames = rendering.frames;
    const body = new ReadableStream<Uint8Array>({
        async start(controller) {
            for (const frame of frames) {
                controller.enqueue(encoder.encode(finish(frame.line)));
                if (frame.delayMs) await sleep(frame.delayMs);
            }
            controller.close();
        },
    });
    return new Response(body, { status: rendering.status, headers: TEXT_HEADERS });
}

/** Answers a terminal client. `sleep` is injectable so tests skip the animation delays. */
export async function routeTerminal(request: Request, store: JournalStore, sleep: Sleep = defaultSleep): Promise<Response> {
    const url = new URL(request.url);
    const isPlain = url.searchParams.has('plain');
    const context: ScreenContext = { host: url.host, origin: url.origin, now: new Date(), isPlain, lang: langFrom(url) };
    const [screen = '', argument = ''] = url.pathname.toLowerCase().split('/').filter(Boolean);
    const rendering = request.method === 'POST'
        ? await renderPost(screen, argument, request, context, store)
        : await renderGet(screen, argument, context, store);
    return respond(rendering, isPlain, sleep);
}
