import { test } from 'node:test';
import assert from 'node:assert/strict';
import middleware from '../middleware.ts';

const SITE = 'https://defis-nationale-2026.vercel.app';
const BROWSER_ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';

// Regression: returning nothing from Vercel middleware crashed every request
// with 500 MIDDLEWARE_INVOCATION_FAILED, website included.
test('browsers are always handed to the static site with an explicit continue', async () => {
    const response = await middleware(new Request(`${SITE}/`, { headers: { accept: BROWSER_ACCEPT } }));
    assert.equal(response.headers.get('x-middleware-next'), '1');
    assert.equal(response.status, 200);
});

test('built assets continue to the static site even for curl', async () => {
    const response = await middleware(new Request(`${SITE}/assets/index.js`, { headers: { accept: '*/*' } }));
    assert.equal(response.headers.get('x-middleware-next'), '1');
});

test('curl gets the terminal home screen', async () => {
    const response = await middleware(new Request(`${SITE}/`, { headers: { accept: '*/*', 'user-agent': 'curl/8.5.0' } }));
    assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
    assert.equal(response.headers.get('x-middleware-next'), null);
    assert.match(await response.text(), /COMMANDES/);
});

// Vercel loads the middleware without a bundler, so every import on the
// capsule path (challenges.ts, scoring.ts) needs an explicit .ts extension.
// The same holds for the French strings, which come from src/i18n.
test('curl reaches the capsule challenge and the profile through the middleware, in both languages', async () => {
    const cases = [['/capsule/2046', /DÉFI DE LA CAPSULE/], ['/profile', /GAGNER DES POINTS/], ['/capsule/2046?lang=en', /CAPSULE CHALLENGE/], ['/profile?lang=en', /HOW TO EARN POINTS/]] as const;
    for (const [path, expected] of cases) {
        const response = await middleware(new Request(`${SITE}${path}`, { headers: { accept: '*/*', 'user-agent': 'curl/8.5.0' } }));
        assert.equal(response.status, 200, path);
        assert.match(await response.text(), expected, path);
    }
});
