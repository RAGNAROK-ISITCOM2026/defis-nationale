import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { useProgress } from '../game/state/progress';
import { CurlTip, RouteShell } from './RouteShell';

type Entry = { id: string; by: string; at: number };
/** One line of the shared journal: the exhibit, and who added it or how often it was collected. */
type SharedRow = { id: string; note: string };
type JournalPayload = { entries?: Entry[]; counts?: Record<string, number> };

/**
 * /api/journal answers in two shapes. The local archive server (server/api.mjs)
 * lists entries with a name and a time. Production on Vercel
 * (src/journal/journalApi.ts) keeps only a count per exhibit and never stores
 * names. Both become the same rows here; anything else counts as unreachable.
 */
function toSharedRows(data: JournalPayload): SharedRow[] | null {
    if (Array.isArray(data.entries)) {
        return [...data.entries].reverse().map(j => ({
            id: j.id,
            note: `added by ${j.by} · ${new Date(j.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        }));
    }
    if (data.counts && typeof data.counts === 'object') {
        return Object.entries(data.counts)
            .filter(([, count]) => count > 0)
            .sort((a, b) => b[1] - a[1])
            .map(([id, count]) => ({ id, note: `collected ${count}× by the crew` }));
    }
    return null;
}

/** /journal — your field journal, plus the journal shared with friends through the API. */
export function JournalPage() {
    const { journal } = useProgress();
    const [shared, setShared] = useState<SharedRow[] | null>(null);

    useEffect(() => {
        fetch('/api/journal', { headers: { Accept: 'application/json' } })
            .then(r => (r.ok ? r.json() : Promise.reject()))
            .then((d: JournalPayload) => setShared(toSharedRows(d)))
            .catch(() => setShared(null));
    }, [journal.length]);

    const byId = (id: string) => TIMELINE_EVENTS.find(e => e.id === id);
    return (
        <RouteShell route="/journal" title="Journal">
            <section className="profile-card route-hero">
                <span className="profile-label">FIELD JOURNAL</span>
                <h1>{journal.length} record{journal.length === 1 ? '' : 's'} kept</h1>
                <p>Add records from an achievement card (+25 points each). Friends can add to the shared journal from anywhere:</p>
                <CurlTip command={'curl -d "id=higgs" <url>/journal'} />
            </section>
            <div className="profile-columns">
                <section className="profile-card">
                    <h2>Your journal</h2>
                    {journal.length ? <ol className="achievement-log">
                        {journal.map(id => { const e = byId(id); return e && <li key={id} className="is-found"><span className="log-year">{yearText(e)}</span><div className="log-body"><Link to={`/exhibit/${id}`}><strong>{e.title}</strong></Link><small>{e.category}</small></div><span className="log-points">+25</span></li>; })}
                    </ol> : <p className="route-empty">Nothing yet. Open an achievement and press “Add to journal”.</p>}
                </section>
                <section className="profile-card">
                    <h2>Shared journal</h2>
                    {shared === null ? <p className="route-empty">The shared journal needs the archive server (npm run dev or npm run serve).</p>
                        : shared.length ? <ol className="achievement-log">
                            {shared.map(j => { const e = byId(j.id); return e && <li key={j.id} className="is-found"><span className="log-year">{yearText(e)}</span><div className="log-body"><strong>{e.title}</strong><small>{j.note}</small></div><span className="log-points">📡</span></li>; })}
                        </ol> : <p className="route-empty">No shared records yet.</p>}
                </section>
            </div>
        </RouteShell>
    );
}
