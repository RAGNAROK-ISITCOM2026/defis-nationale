import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES, TIMELINE_EVENTS, type Category } from '../data/timelineEvents';

/** Points awarded by the archive. */
export const POINTS = { discovery: 100, journal: 25, categoryComplete: 250, allComplete: 1000 } as const;

export const RANKS = [
    { min: 0, title: 'Cadet Traveller' },
    { min: 500, title: 'Field Archivist' },
    { min: 1200, title: 'Time Cartographer' },
    { min: 2200, title: 'Chrono Curator' },
    { min: 3500, title: 'Keeper of the Archive' },
];

type Progress = {
    traveller: string;
    destination: number;
    /** Exhibit id → time it was first discovered (ms). */
    discovered: Record<string, number>;
    journal: string[];
    startedAt: number;
};

type ProgressApi = Progress & {
    score: number;
    rank: { title: string; next?: { title: string; min: number } };
    categoryProgress: { category: Category; found: number; total: number }[];
    setTraveller: (name: string) => void;
    setDestination: (year: number) => void;
    /** Marks an exhibit as discovered. Returns the points gained (0 if already known). */
    discover: (id: string) => number;
    addToJournal: (id: string) => void;
    reset: () => void;
};

const KEY = 'chronicle-progress';
const empty = (): Progress => ({ traveller: '', destination: 2046, discovered: {}, journal: [], startedAt: Date.now() });

const load = (): Progress => {
    try {
        const raw = sessionStorage.getItem(KEY);
        if (raw) return { ...empty(), ...JSON.parse(raw) };
    } catch { /* storage unavailable: start fresh */ }
    return empty();
};

const categoryOf = (id: string) => TIMELINE_EVENTS.find(e => e.id === id)?.category;
const totalIn = (category: Category) => TIMELINE_EVENTS.filter(e => e.category === category).length;

export function computeScore(discovered: Record<string, number>, journal: string[]) {
    const ids = Object.keys(discovered);
    let score = ids.length * POINTS.discovery + journal.length * POINTS.journal;
    for (const category of CATEGORIES) {
        if (ids.filter(id => categoryOf(id) === category).length === totalIn(category)) score += POINTS.categoryComplete;
    }
    if (ids.length === TIMELINE_EVENTS.length) score += POINTS.allComplete;
    return score;
}

const ProgressContext = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<Progress>(load);

    useEffect(() => {
        try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
    }, [state]);

    // A ref lets discover() report the points synchronously, before React re-renders.
    const latest = useRef(state);
    latest.current = state;

    const discover = useCallback((id: string) => {
        const current = latest.current;
        if (current.discovered[id]) return 0;
        const updated = { ...current, discovered: { ...current.discovered, [id]: Date.now() } };
        latest.current = updated;
        setState(s => (s.discovered[id] ? s : { ...s, discovered: { ...s.discovered, [id]: updated.discovered[id] } }));
        return computeScore(updated.discovered, current.journal) - computeScore(current.discovered, current.journal);
    }, []);

    const api = useMemo<ProgressApi>(() => {
        const score = computeScore(state.discovered, state.journal);
        const index = RANKS.reduce((best, r, i) => (score >= r.min ? i : best), 0);
        return {
            ...state,
            score,
            rank: { title: RANKS[index].title, next: RANKS[index + 1] },
            categoryProgress: CATEGORIES.map(category => ({
                category,
                total: totalIn(category),
                found: Object.keys(state.discovered).filter(id => categoryOf(id) === category).length,
            })),
            setTraveller: traveller => setState(s => ({ ...s, traveller })),
            setDestination: destination => setState(s => ({ ...s, destination })),
            discover,
            addToJournal: id => setState(s => (s.journal.includes(id) ? s : { ...s, journal: [...s.journal, id] })),
            reset: () => setState(empty()),
        };
    }, [state, discover]);

    return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
    const ctx = useContext(ProgressContext);
    if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
    return ctx;
}
