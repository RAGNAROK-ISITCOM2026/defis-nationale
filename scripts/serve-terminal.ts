/**
 * Local stand-in for Vercel: feeds Node HTTP requests through middleware.ts so
 * the terminal version can be tried with real curl before deploying.
 *   npm run terminal          → curl localhost:3000
 * Browsers are not served here; run `npm run dev-nolog`, whose /api requests
 * are proxied to this server so both sides share one journal.
 */
import { createServer, type IncomingMessage } from 'node:http';
import middleware from '../middleware.ts';

const PORT = Number(process.env.PORT ?? 3000);

async function toRequest(incoming: IncomingMessage): Promise<Request> {
    const chunks: Buffer[] = [];
    for await (const chunk of incoming) chunks.push(chunk as Buffer);
    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming.headers)) if (typeof value === 'string') headers.set(name, value);
    const hasBody = incoming.method !== 'GET' && incoming.method !== 'HEAD';
    return new Request(`http://${incoming.headers.host}${incoming.url}`, {
        method: incoming.method,
        headers,
        body: hasBody ? Buffer.concat(chunks) : undefined,
    });
}

createServer(async (incoming, outgoing) => {
    try {
        const response = await middleware(await toRequest(incoming));
        if (response.headers.get('x-middleware-next') === '1') {
            outgoing.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            outgoing.end('This local server answers terminal clients only. For the website run: npm run dev-nolog\n');
            return;
        }
        outgoing.writeHead(response.status, Object.fromEntries(response.headers));
        if (response.body) for await (const chunk of response.body) outgoing.write(chunk);
        outgoing.end();
    } catch (error) {
        console.error('Terminal request failed:', error);
        outgoing.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        outgoing.end('Internal error, see the server log.\n');
    }
}).listen(PORT, '127.0.0.1', () => console.log(`Terminal version on http://localhost:${PORT}  →  curl localhost:${PORT}`));
