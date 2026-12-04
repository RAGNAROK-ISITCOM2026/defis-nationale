import type { CrewCounts } from './journalStore.ts';
import { JOURNAL_API_PATH } from './journalApi.ts';

/**
 * Browser side of the shared crew journal.
 * Failure direction: OPEN. Every call resolves to null when the API is
 * unreachable (offline, plain `vite` dev without the terminal server), and the
 * museum keeps working on the traveller's local journal alone.
 */
export async function fetchCrewCounts(): Promise<CrewCounts | null> {
    try {
        const response = await fetch(JOURNAL_API_PATH, { headers: { Accept: 'application/json' } });
        if (!response.ok) return null;
        const body = await response.json() as { counts?: CrewCounts };
        return body.counts ?? null;
    } catch {
        return null; // network failure or non-JSON answer: fail open, see above
    }
}

/** The crew's shared record: stories collected per exhibit and capsule challenges solved per year. */
export interface CrewJournal { counts: CrewCounts; wins: CrewCounts }

/**
 * Reads GET /api/journal in either shape it can arrive in: production answers
 * { counts, wins }, the local archive server (server/api.mjs) lists named entries
 * instead, and those yield null here. Never throws: callers fall back on their own.
 */
export function parseCrewJournal(body: unknown): CrewJournal | null {
    const data = body as { counts?: unknown; wins?: unknown } | null;
    if (!data || typeof data.counts !== 'object' || data.counts === null) return null;
    const wins = typeof data.wins === 'object' && data.wins !== null ? data.wins as CrewCounts : {};
    return { counts: data.counts as CrewCounts, wins };
}

/**
 * Exhibits collected by someone else between two reads of the crew counts: a
 * curl -d "id=…" from a terminal, or another visitor of the museum.
 */
export function newlyCollected(before: CrewCounts, after: CrewCounts): string[] {
    return Object.keys(after).filter(id => (after[id] ?? 0) > (before[id] ?? 0));
}

/** Records one collection; resolves to the exhibit's new crew count, or null. */
export async function collectStory(exhibitId: string): Promise<number | null> {
    try {
        const response = await fetch(JOURNAL_API_PATH, {
            method: 'POST',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: exhibitId }),
        });
        if (!response.ok) return null;
        const body = await response.json() as { count?: number };
        return typeof body.count === 'number' ? body.count : null;
    } catch {
        return null; // fail open, see above
    }
}
