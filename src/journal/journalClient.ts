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
