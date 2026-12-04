/**
 * The crew's shared field journal: how many travellers collected each exhibit.
 * This module is the only place that reads or writes journal state. It stores
 * exhibit ids, capsule years and counters only, never traveller names or any
 * personal data.
 */
export type CrewCounts = Readonly<Record<string, number>>;

export interface JournalStore {
    readCounts(): Promise<CrewCounts>;
    /** Adds one collection for the exhibit and returns its new count. */
    collect(exhibitId: string): Promise<number>;
    /** Capsule year → how many times the crew solved its challenge. */
    readWins(): Promise<CrewCounts>;
    /** Adds one solved challenge for the capsule year and returns its new count. */
    recordWin(year: number): Promise<number>;
}

export class JournalUnavailableError extends Error {}

const JOURNAL_KEY = 'chronicle:crew-journal';
const WINS_KEY = 'chronicle:crew-challenges';

/** Adds one to a counter in a map and returns the new value. */
function bump(map: Map<string, number>, field: string): number {
    const next = (map.get(field) ?? 0) + 1;
    map.set(field, next);
    return next;
}

/** Process-local store for `npm test` and local development only. */
export function createMemoryStore(): JournalStore {
    const counts = new Map<string, number>();
    const wins = new Map<string, number>();
    return {
        async readCounts() { return Object.fromEntries(counts); },
        async collect(exhibitId) { return bump(counts, exhibitId); },
        async readWins() { return Object.fromEntries(wins); },
        async recordWin(year) { return bump(wins, String(year)); },
    };
}

interface RestConfig { url: string; token: string }

async function sendCommand(config: RestConfig, command: (string | number)[]): Promise<Response> {
    try {
        return await fetch(config.url, {
            method: 'POST',
            headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(command),
            signal: AbortSignal.timeout(3000), // keeps every curl answer well under the 10 s limit
        });
    } catch (error) {
        throw new JournalUnavailableError(`Journal store unreachable for ${command[0]}: ${(error as Error).name}`);
    }
}

async function runCommand(config: RestConfig, command: (string | number)[]): Promise<unknown> {
    const response = await sendCommand(config, command);
    const payload = await response.json().catch(() => ({ error: 'unreadable response' })) as { result?: unknown; error?: string };
    if (!response.ok || payload.error) {
        throw new JournalUnavailableError(`Journal store rejected ${command[0]}: ${payload.error ?? response.status}`);
    }
    return payload.result;
}

/** HGETALL answers a flat [field, value, field, value, …] array. */
function pairsToCounts(result: unknown): CrewCounts {
    const flat = Array.isArray(result) ? result.map(String) : [];
    const counts: Record<string, number> = {};
    for (let i = 0; i + 1 < flat.length; i += 2) counts[flat[i]] = Number(flat[i + 1]) || 0;
    return counts;
}

/** Upstash Redis over its REST API, so no client library is needed. */
export function createUpstashStore(config: RestConfig): JournalStore {
    return {
        async readCounts() { return pairsToCounts(await runCommand(config, ['HGETALL', JOURNAL_KEY])); },
        async collect(exhibitId) { return Number(await runCommand(config, ['HINCRBY', JOURNAL_KEY, exhibitId, 1])); },
        async readWins() { return pairsToCounts(await runCommand(config, ['HGETALL', WINS_KEY])); },
        async recordWin(year) { return Number(await runCommand(config, ['HINCRBY', WINS_KEY, String(year), 1])); },
    };
}

function createUnconfiguredStore(reason: string): JournalStore {
    const refuse = async (): Promise<never> => { throw new JournalUnavailableError(reason); };
    return { readCounts: refuse, collect: refuse, readWins: refuse, recordWin: refuse };
}

export type Environment = Readonly<Record<string, string | undefined>>;

/**
 * Picks the store from the environment. The Vercel Marketplace Upstash
 * integration injects either the KV_* or the UPSTASH_* pair, so both are read.
 *
 * Failure direction when running on Vercel without credentials: CLOSED for the
 * journal only. Journal reads and writes are refused with a clear error, while
 * every other screen and the web site stay up, because the challenge eliminates
 * a site whose root does not answer. We never fall back to memory on Vercel:
 * each function instance would keep its own counts, and the shared state would
 * quietly look wrong on each side.
 */
export function storeFromEnv(env: Environment): JournalStore {
    const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
    const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
    if (url && token) return createUpstashStore({ url, token });
    if (env.VERCEL === '1') {
        const reason = 'Journal storage is not configured: connect Upstash Redis (KV_REST_API_URL / KV_REST_API_TOKEN).';
        console.error(reason);
        return createUnconfiguredStore(reason);
    }
    return createMemoryStore();
}
