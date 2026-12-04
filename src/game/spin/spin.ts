import { PAST_QUIZZES } from './quizPast.ts';
import { FUTURE_QUIZZES } from './quizFuture.ts';
import type { YearQuiz } from './quizTypes.ts';

export const FIRST_YEAR = 2006;
export const LAST_YEAR = 2046;
export const SPIN_YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
export const POINTS_PER_ANSWER = 10;

export const QUIZZES: Record<number, YearQuiz> = Object.fromEntries([...PAST_QUIZZES, ...FUTURE_QUIZZES].map(q => [q.year, q]));

/**
 * A genuinely random year, 2006–2046 inclusive. Uses the browser's cryptographic
 * generator (with rejection sampling, so every year is equally likely).
 */
export function randomYear(): number {
    const count = SPIN_YEARS.length;
    const c = globalThis.crypto;
    if (c?.getRandomValues) {
        const limit = Math.floor(0x100000000 / count) * count;
        const buf = new Uint32Array(1);
        do c.getRandomValues(buf); while (buf[0] >= limit);
        return FIRST_YEAR + (buf[0] % count);
    }
    return FIRST_YEAR + Math.floor(Math.random() * count);
}

export type SpinRank = 'master' | 'explorer' | 'discoverer' | 'rookie';
/** 40–50 Master of Time · 30–39 History Explorer · 20–29 Curious Discoverer · 0–19 Rookie Archivist. */
export const rankFor = (score: number): SpinRank => (score >= 40 ? 'master' : score >= 30 ? 'explorer' : score >= 20 ? 'discoverer' : 'rookie');

/** Shuffles answer positions so the right answer is not always in the same place. */
export function shuffledOrder(length = 4): number[] {
    const order = Array.from({ length }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    return order;
}
