/**
 * Vercel Routing Middleware: runs before static files, so the same URL can
 * answer a browser with the React site and curl with the terminal version.
 * See README.md, "Terminal version (curl)".
 */
declare const process: { env: Record<string, string | undefined> };

export const config = { runtime: 'nodejs' };

/** Same response as `next()` from @vercel/functions: let the static site answer. */
const continueToSite = () => new Response(null, { headers: { 'x-middleware-next': '1' } });

export default async function middleware(request: Request): Promise<Response> {
    try {
        // Loaded inside the try so that even a failing import cannot take the website down.
        const { handleRequest } = await import('./src/server/requestHandler.ts');
        return (await handleRequest(request, process.env)) ?? continueToSite();
    } catch (error) {
        console.error('Terminal middleware failed:', error);
        // Failure direction: OPEN for browsers, which still get the normal site,
        // because a broken terminal version must never hide the web app.
        // Terminal clients get a 500 naming the error, so it can be diagnosed
        // from curl alone. The message holds no secrets: credentials are only
        // read from the environment, never interpolated into errors.
        if ((request.headers.get('accept') ?? '').includes('text/html')) return continueToSite();
        return new Response(`Chronicle Archive: the terminal version failed.\n${(error as Error).message}\n`, {
            status: 500,
            headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
        });
    }
}
