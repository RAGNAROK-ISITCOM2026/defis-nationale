/**
 * Vercel Routing Middleware: runs before static files, so the same URL can
 * answer a browser with the React site and curl with the terminal version.
 * Returning nothing lets Vercel continue to the static site.
 * See README.md, "Terminal version (curl)".
 */
import { JOURNAL_API_PATH, routeJournalApi } from './src/journal/journalApi.ts';
import { storeFromEnv } from './src/journal/journalStore.ts';
import { routeTerminal, wantsTerminal } from './src/terminal/router.ts';

declare const process: { env: Record<string, string | undefined> };

const store = storeFromEnv(process.env);

export default function middleware(request: Request): Promise<Response> | undefined {
    const { pathname } = new URL(request.url);
    if (pathname === JOURNAL_API_PATH) return routeJournalApi(request, store);
    // Built assets (/assets/*.js, /style.css, /favicon.png) always go to the static site.
    if (pathname.includes('.')) return undefined;
    if (!wantsTerminal(request.headers)) return undefined;
    return routeTerminal(request, store);
}
