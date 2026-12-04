import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES, TIMELINE_EVENTS, type Category } from '../data/timelineEvents';
import type { ChallengeResult } from '../achievements/challenges';
import { computeScore, rankFor, totalIn } from './scoring';

// Points, ranks and scoring live in scoring.ts so the curl /profile screen uses the same rules.
export { POINTS, RANKS, computeScore } from './scoring';

type Progress = {
    traveller: string;
    destination: number;
    /** Exhibit id → time it was first discovered (ms). */
    discovered: Record<string, number>;
    journal: string[];
    startedAt: number;
    /** Challenge id → outcome. */
    challenges: Record<string, ChallengeResult>;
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
    recordChallenge: (id: string, won: boolean, points: number) => void;
    /** Latest journal entry that arrived from someone else (e.g. a friend using curl). */
    remoteNote: { id: string; by: string; at: number } | null;
    reset: () => void;
};

const KEY = 'chronicle-progress';
const empty = (): Progress => ({ traveller: '', destination: 2046, discovered: {}, journal: [], startedAt: Date.now(), challenges: {} });

const load = (): Progress => {
    try {
        const raw = sessionStorage.getItem(KEY);
        if (raw) return { ...empty(), ...JSON.parse(raw) };
    } catch { /* storage unavailable: start fresh */ }
    return empty();
};

const categoryOf = (id: string) => TIMELINE_EVENTS.find(e => e.id === id)?.category;

const ProgressContext = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<Progress>(load);

    useEffect(() => {
        try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
    }, [state]);

    // A ref lets discover() report the points synchronously, before React re-renders.
    const latest = useRef(state);
    latest.current = state;

    // The journal is shared with the server (server/api.mjs), so friends can add to it with
    // curl -d "id=higgs" <url>/journal. Poll for their entries; quietly skip if there is no API.
    const [remoteNote, setRemoteNote] = useState<ProgressApi['remoteNote']>(null);
    useEffect(() => {
        let alive = true;
        const poll = async () => {
            try {
                const res = await fetch('/api/journal', { headers: { Accept: 'application/json' } });
                if (!res.ok) return;
                const data = await res.json() as { entries?: { id: string; by: string; at: number }[] };
                const s = latest.current;
                const fresh = (data.entries ?? []).filter(e => e.at >= s.startedAt && !s.journal.includes(e.id) && TIMELINE_EVENTS.some(t => t.id === e.id));
                if (!alive || !s.traveller || !fresh.length) return;
                setState(cur => ({ ...cur, journal: [...cur.journal, ...fresh.map(e => e.id).filter(id => !cur.journal.includes(id))] }));
                setRemoteNote(fresh[fresh.length - 1]);
            } catch { /* static hosting: no API */ }
        };
        const timer = window.setInterval(poll, 5000); void poll();
        return () => { alive = false; window.clearInterval(timer); };
    }, []);

    const discover = useCallback((id: string) => {
        const current = latest.current;
        if (current.discovered[id]) return 0;
        const updated = { ...current, discovered: { ...current.discovered, [id]: Date.now() } };
        latest.current = updated;
        setState(s => (s.discovered[id] ? s : { ...s, discovered: { ...s.discovered, [id]: updated.discovered[id] } }));
        return computeScore(updated.discovered, current.journal, current.challenges) - computeScore(current.discovered, current.journal, current.challenges);
    }, []);

    const api = useMemo<ProgressApi>(() => {
        const score = computeScore(state.discovered, state.journal, state.challenges);
        const rank = rankFor(score);
        return {
            ...state,
            score,
            rank: { title: rank.title, next: rank.next },
            categoryProgress: CATEGORIES.map(category => ({
                category,
                total: totalIn(category),
                found: Object.keys(state.discovered).filter(id => categoryOf(id) === category).length,
            })),
            setTraveller: traveller => setState(s => ({ ...s, traveller })),
            setDestination: destination => setState(s => ({ ...s, destination })),
            discover,
            addToJournal: id => {
                setState(s => (s.journal.includes(id) ? s : { ...s, journal: [...s.journal, id] }));
                void fetch('/api/journal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, by: state.traveller || 'traveller' }) }).catch(() => undefined);
            },
            remoteNote,
            recordChallenge: (id, won, points) => setState(s => (s.challenges[id] ? s : { ...s, challenges: { ...s.challenges, [id]: { won, points, at: Date.now() } } })),
            reset: () => setState(empty()),
        };
    }, [state, discover, remoteNote]);

    return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
    const ctx = useContext(ProgressContext);
    if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
    return ctx;
}
