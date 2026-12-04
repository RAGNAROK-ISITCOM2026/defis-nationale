import { CATEGORIES, TIMELINE_EVENTS, type Category } from '../data/timelineEvents.ts';
import type { ChallengeResult } from '../achievements/challenges.ts';

/**
 * The archive's points and ranks, shared by the web profile (progress.tsx) and
 * the curl /profile screen. Kept free of React so the terminal middleware,
 * which Vercel runs without a bundler, can load it; hence the explicit `.ts`
 * import extensions.
 */
export const POINTS = { discovery: 100, journal: 25, categoryComplete: 250, allComplete: 1000 } as const;

export const RANKS = [
    { min: 0, title: 'Cadet Traveller' },
    { min: 600, title: 'Field Archivist' },
    { min: 1600, title: 'Time Cartographer' },
    { min: 3000, title: 'Chrono Curator' },
    { min: 4800, title: 'Keeper of the Archive' },
    { min: 6500, title: 'Walker Between Worlds' },
];

export interface Rank { title: string; min: number; next?: { title: string; min: number } }

const categoryOf = (id: string) => TIMELINE_EVENTS.find(e => e.id === id)?.category;
export const totalIn = (category: Category) => TIMELINE_EVENTS.filter(e => e.category === category).length;

export function computeScore(discovered: Record<string, number>, journal: string[], challenges: Record<string, ChallengeResult> = {}) {
    const ids = Object.keys(discovered);
    let score = ids.length * POINTS.discovery + journal.length * POINTS.journal;
    for (const c of Object.values(challenges)) if (c.won) score += c.points;
    for (const category of CATEGORIES) {
        if (ids.filter(id => categoryOf(id) === category).length === totalIn(category)) score += POINTS.categoryComplete;
    }
    if (ids.length === TIMELINE_EVENTS.length) score += POINTS.allComplete;
    return score;
}

/** The highest rank the score reaches, and the one after it. */
export function rankFor(score: number): Rank {
    const index = RANKS.reduce((best, r, i) => (score >= r.min ? i : best), 0);
    return { ...RANKS[index], next: RANKS[index + 1] };
}
