import { JOURNAL_API_PATH, routeJournalApi } from '../journal/journalApi.ts';
import { storeFromEnv, type Environment, type JournalStore } from '../journal/journalStore.ts';
import { routeTerminal, wantsTerminal } from '../terminal/router.ts';

let store: JournalStore | undefined;

/**
 * Decides who answers a request. Resolves to null when the static site should
 * answer (browsers, built assets); otherwise to the terminal or JSON response.
 */
export async function handleRequest(request: Request, env: Environment): Promise<Response | null> {
    const { pathname } = new URL(request.url);
    store ??= storeFromEnv(env);
    if (pathname === JOURNAL_API_PATH) return routeJournalApi(request, store);
    // Built assets (/assets/*.js, /style.css, /favicon.png) always go to the static site.
    if (pathname.includes('.')) return null;
    if (!wantsTerminal(request.headers)) return null;
    return routeTerminal(request, store);
}
