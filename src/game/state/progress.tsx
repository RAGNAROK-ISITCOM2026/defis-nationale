import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES, TIMELINE_EVENTS, type Category } from '../data/timelineEvents';
import type { ChallengeResult } from '../achievements/challenges';
import { computeScore, rankFor, totalIn } from './scoring';
import { newlyCollected, parseCrewJournal, type CrewJournal } from '../../journal/journalClient';
import type { CrewCounts } from '../../journal/journalStore';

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
    /** Latest journal entry that arrived from someone else (e.g. a friend using curl). `by` is empty when the API gives no name. */
    remoteNote: { id: string; by: string; at: number } | null;
    /** The crew's shared record, as the curl screens show it; null until read, or without the production API. */
    crew: CrewJournal | null;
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

    // The journal is shared with the server, so friends can add to it with
    // curl -d "id=higgs" <url>/journal. Poll for their entries; quietly skip if there is no API.
    // Two servers answer: the local archive server (server/api.mjs) lists named entries, while
    // production (Vercel + Redis) only keeps counts, so new collections are found by comparing reads.
    const [remoteNote, setRemoteNote] = useState<ProgressApi['remoteNote']>(null);
    const [crew, setCrew] = useState<CrewJournal | null>(null);
    const lastCounts = useRef<CrewCounts | null>(null);
    useEffect(() => {
        let alive = true;
        const receive = (arrivals: { id: string; by: string }[]) => {
            const s = latest.current;
            const fresh = arrivals.filter(a => !s.journal.includes(a.id) && TIMELINE_EVENTS.some(t => t.id === a.id));
            if (!alive || !s.traveller || !fresh.length) return;
            setState(cur => ({ ...cur, journal: [...cur.journal, ...fresh.map(a => a.id).filter(id => !cur.journal.includes(id))] }));
            setRemoteNote({ ...fresh[fresh.length - 1], at: Date.now() });
        };
        const poll = async () => {
            try {
                const res = await fetch('/api/journal', { headers: { Accept: 'application/json' } });
                if (!res.ok) return;
                const data = await res.json() as { entries?: { id: string; by: string; at: number }[] };
                const shared = parseCrewJournal(data);
                if (!shared) {
                    receive((data.entries ?? []).filter(e => e.at >= latest.current.startedAt));
                    return;
                }
                if (alive) setCrew(shared);
                // The first read is the baseline: only collections made after it are someone else's news.
                const before = lastCounts.current;
                lastCounts.current = shared.counts;
                if (before) receive(newlyCollected(before, shared.counts).map(id => ({ id, by: '' })));
            } catch { /* static hosting or offline: fail open, the museum runs on the local journal */ }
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
            crew,
            recordChallenge: (id, won, points) => setState(s => (s.challenges[id] ? s : { ...s, challenges: { ...s.challenges, [id]: { won, points, at: Date.now() } } })),
            reset: () => setState(empty()),
        };
    }, [state, discover, remoteNote, crew]);

    return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
    const ctx = useContext(ProgressContext);
    if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
    return ctx;
}
