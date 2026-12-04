import { findExhibit } from '../game/data/exhibitLookup.ts';
import { JournalUnavailableError, type JournalStore } from './journalStore.ts';

export const JOURNAL_API_PATH = '/api/journal';

const json = (status: number, body: unknown) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function readExhibitId(request: Request): Promise<string> {
    try {
        const body = await request.json() as { id?: unknown };
        return typeof body.id === 'string' ? body.id : '';
    } catch (error) {
        if (error instanceof SyntaxError) return '';
        throw error;
    }
}

/**
 * JSON twin of the terminal journal, used by the web museum.
 * GET  → { counts, wins }  POST { id } → { id, count }
 * `wins` (capsule year → challenges solved) lets the web show the crew record too.
 * Store failures answer 503 (reads and writes) so the web can keep running on
 * its local journal; unknown exhibits answer 400 and change nothing.
 */
export async function routeJournalApi(request: Request, store: JournalStore): Promise<Response> {
    try {
        if (request.method === 'GET') {
            const [counts, wins] = await Promise.all([store.readCounts(), store.readWins()]);
            return json(200, { counts, wins });
        }
        if (request.method !== 'POST') return json(405, { error: 'Use GET or POST.' });
        const event = findExhibit(await readExhibitId(request));
        if (!event) return json(400, { error: 'Unknown exhibit id.' });
        return json(200, { id: event.id, count: await store.collect(event.id) });
    } catch (error) {
        if (!(error instanceof JournalUnavailableError)) throw error;
        // Logged so a production 503 can be diagnosed; the message never holds the token.
        console.error(error.message);
        return json(503, { error: 'The crew journal is unreachable right now.' });
    }
}
