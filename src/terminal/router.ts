import { TIMELINE_EVENTS } from '../game/data/timelineEvents.ts';
import { findExhibit } from '../game/data/exhibitLookup.ts';
import { JournalUnavailableError, type CrewCounts, type JournalStore } from '../journal/journalStore.ts';
import { stripAnsi, tone, wrap } from './ansi.ts';
import { MAX_YEAR, capsuleFrames, type Frame } from './capsule.ts';
import { exhibitScreen } from './exhibitScreen.ts';
import { journalScreen } from './journalScreen.ts';
import { homeScreen, notFoundScreen, timelineScreen, type ScreenContext } from './screens.ts';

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
 * Failure direction for journal READS: OPEN. A screen that shows journal counts
 * still renders, with a note that the journal is unreachable, because the
 * rest of the archive does not depend on it.
 */
async function readCountsOrNull(store: JournalStore): Promise<CrewCounts | null> {
    try {
        return await store.readCounts();
    } catch (error) {
        if (!(error instanceof JournalUnavailableError)) throw error;
        // Logged so a production outage can be diagnosed; the message never holds the token.
        console.error(error.message);
        return null;
    }
}

async function renderGet(screen: string, argument: string, context: ScreenContext, store: JournalStore): Promise<Rendering> {
    if (screen === '' || screen === 'help') return { status: 200, lines: homeScreen(context) };
    if (screen === 'timeline') return { status: 200, lines: timelineScreen(context, await readCountsOrNull(store)) };
    if (screen === 'journal') return { status: 200, lines: journalScreen(context, { counts: await readCountsOrNull(store) }) };
    if (screen === 'capsule') return { status: 200, frames: capsuleFrames(context, Number(argument) || MAX_YEAR) };
    const event = screen === 'exhibit' ? findExhibit(argument) : undefined;
    if (!event) return { status: 404, lines: notFoundScreen(context, `/${[screen, argument].filter(Boolean).join('/')}`) };
    const counts = await readCountsOrNull(store);
    return { status: 200, lines: exhibitScreen(context, { event, counts }) };
}

function unknownExhibit(token: string): Rendering {
    const ids = TIMELINE_EVENTS.map(event => event.id).join('  ');
    return { status: 400, lines: [
        '',
        `  ${tone.red('✕')} No exhibit called ${tone.amber(`"${token.slice(0, 40)}"`)}. Use an id or a year:`,
        ...wrap(ids, 74).map(line => `  ${tone.dim(line)}`),
        '',
    ] };
}

/**
 * Failure direction for journal WRITES: CLOSED. If the store cannot save, the
 * traveller gets a 503 and is told nothing was recorded; we never print a
 * stamp for a collection that did not happen.
 */
async function renderPost(screen: string, request: Request, context: ScreenContext, store: JournalStore): Promise<Rendering> {
    if (screen !== 'journal') {
        return { status: 405, lines: ['', `  ${tone.red('✕')} Only /journal accepts -d. Try: curl ${tone.amber(`-d "id=higgs" ${context.host}/journal`)}`, ''] };
    }
    const form = new URLSearchParams(await request.text());
    const token = form.get('id') ?? new URL(request.url).searchParams.get('id') ?? '';
    const event = findExhibit(token);
    if (!event) return unknownExhibit(token);
    try {
        const count = await store.collect(event.id);
        const counts = await readCountsOrNull(store);
        return { status: 200, lines: journalScreen(context, { counts, collected: { event, count, at: new Date() } }) };
    } catch (error) {
        if (!(error instanceof JournalUnavailableError)) throw error;
        console.error(error.message);
        return { status: 503, lines: ['', `  ${tone.red('✕')} The journal could not be reached, so nothing was saved. Please try again.`, ''] };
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
    const context: ScreenContext = { host: url.host, origin: url.origin, now: new Date(), isPlain };
    const [screen = '', argument = ''] = url.pathname.toLowerCase().split('/').filter(Boolean);
    const rendering = request.method === 'POST'
        ? await renderPost(screen, request, context, store)
        : await renderGet(screen, argument, context, store);
    return respond(rendering, isPlain, sleep);
}
