import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { useProgress } from '../game/state/progress';
import { localeOf, useLang, useT } from '../i18n/i18n';
import { useLocalize } from '../i18n/content';
import type { Strings } from '../i18n/en';
import { RouteShell } from './RouteShell';

type Entry = { id: string; by: string; at: number };
/** One line of the shared journal: the exhibit, and who added it or how often it was collected. */
type SharedRow = { id: string; by?: string; at?: number; count?: number };
type JournalPayload = { entries?: Entry[]; counts?: Record<string, number> };

/**
 * /api/journal answers in two shapes. The local archive server (server/api.mjs)
 * lists entries with a name and a time. Production on Vercel
 * (src/journal/journalApi.ts) keeps only a count per exhibit and never stores
 * names. Both become the same rows here; anything else counts as unreachable.
 */
function toSharedRows(data: JournalPayload): SharedRow[] | null {
    if (Array.isArray(data.entries)) {
        return [...data.entries].reverse().map(j => ({ id: j.id, by: j.by, at: j.at }));
    }
    if (data.counts && typeof data.counts === 'object') {
        return Object.entries(data.counts)
            .filter(([, count]) => count > 0)
            .sort((a, b) => b[1] - a[1])
            .map(([id, count]) => ({ id, count }));
    }
    return null;
}

/** The note under a shared row, written in the visitor's language. */
function rowNote(row: SharedRow, s: Strings, locale: string) {
    if (row.count !== undefined) return s.routes.journal.collected(row.count);
    const time = new Date(row.at ?? 0).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    return s.routes.journal.addedBy(row.by ?? '?', time);
}

/** /journal — your field journal, plus the journal shared with friends through the API. */
export function JournalPage() {
    const { journal } = useProgress();
    const s = useT();
    const lang = useLang();
    const locale = localeOf(lang);
    const localize = useLocalize();
    const j = s.routes.journal;
    const [shared, setShared] = useState<SharedRow[] | null>(null);

    useEffect(() => {
        fetch('/api/journal', { headers: { Accept: 'application/json' } })
            .then(r => (r.ok ? r.json() : Promise.reject()))
            .then((d: JournalPayload) => setShared(toSharedRows(d)))
            .catch(() => setShared(null));
    }, [journal.length]);

    const byId = (id: string) => { const e = TIMELINE_EVENTS.find(x => x.id === id); return e && localize(e); };
    return (
        <RouteShell route="/journal" title={j.title}>
            <section className="profile-card route-hero">
                <span className="profile-label">{j.label}</span>
                <h1>{j.kept(journal.length)}</h1>
                <p>{j.intro}</p>
                {/* The same command the terminal prints; ?lang=en keeps curl's answer in English, as on the terminal. */}
                <p className="curl-tip"><span>$</span> <code>{lang === 'en' ? `curl -d "id=higgs" "${window.location.origin}/journal?lang=en"` : `curl -d "id=higgs" ${window.location.origin}/journal`}</code></p>
            </section>
            <div className="profile-columns">
                <section className="profile-card">
                    <h2>{j.yours}</h2>
                    {journal.length ? <ol className="achievement-log">
                        {journal.map(id => { const e = byId(id); return e && <li key={id} className="is-found"><span className="log-year">{yearText(e)}</span><div className="log-body"><Link to={`/exhibit/${id}`}><strong>{e.title}</strong></Link><small>{s.categories[e.category]}</small></div><span className="log-points">+25</span></li>; })}
                    </ol> : <p className="route-empty">{j.empty}</p>}
                </section>
                <section className="profile-card">
                    <h2>{j.shared}</h2>
                    {shared === null ? <p className="route-empty">{j.offline}</p>
                        : shared.length ? <ol className="achievement-log">
                            {shared.map((row, i) => { const e = byId(row.id); return e && <li key={`${row.id}-${i}`} className="is-found"><span className="log-year">{yearText(e)}</span><div className="log-body"><strong>{e.title}</strong><small>{rowNote(row, s, locale)}</small></div><span className="log-points">📡</span></li>; })}
                        </ol> : <p className="route-empty">{j.sharedEmpty}</p>}
                </section>
            </div>
        </RouteShell>
    );
}
