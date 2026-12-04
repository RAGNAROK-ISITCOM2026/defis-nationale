import { Link, useNavigate, useParams } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { AchievementCard } from '../game/achievements/AchievementCard';
import { eraOf } from '../game/achievements/eras';
import { useProgress } from '../game/state/progress';
import { useT } from '../i18n/i18n';
import { LanguageSwitch } from '../i18n/LanguageSwitch';
import { RouteShell } from './RouteShell';

const wingIndex = (index: number) => (index < 8 ? 0 : index < 16 ? 1 : 2);

/** /exhibit/:id — one achievement. Discovered ones open their era card; others stay sealed. */
export function ExhibitPage() {
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const s = useT();
    const { discovered, journal, addToJournal, crew } = useProgress();
    const index = TIMELINE_EVENTS.findIndex(e => e.id === id.toLowerCase());
    const event = TIMELINE_EVENTS[index];
    const x = s.routes.exhibit;

    if (event && discovered[event.id]) {
        return (
            <div className="route-card-stage">
                <LanguageSwitch />
                <AchievementCard event={event} mode="view" inJournal={journal.includes(event.id)} onJournal={() => addToJournal(event.id)} onClose={() => navigate('/')} />
                <div className="route-card-links">
                    {TIMELINE_EVENTS[index - 1] && <Link to={`/exhibit/${TIMELINE_EVENTS[index - 1].id}`}>← {yearText(TIMELINE_EVENTS[index - 1])}</Link>}
                    <Link to="/timeline">{x.timeline}</Link>
                    {crew && <span>★ {x.collectedBy(crew.counts[event.id] ?? 0)}</span>}
                    {TIMELINE_EVENTS[index + 1] && <Link to={`/exhibit/${TIMELINE_EVENTS[index + 1].id}`}>{yearText(TIMELINE_EVENTS[index + 1])} →</Link>}
                </div>
            </div>
        );
    }

    return (
        <RouteShell route={`/exhibit/${id}`} title={x.title}>
            <section className="profile-card route-hero">
                {event ? <>
                    <span className="profile-label">{x.sealed} · {s.eras[eraOf(event).id].name.toUpperCase()}</span>
                    <h1>{yearText(event)} · ???</h1>
                    <p>{x.notFound(s.categoriesInline[event.category], x.wings[wingIndex(index)])}</p>
                </> : <>
                    <span className="profile-label">{x.missingLabel}</span>
                    <h1>{x.missing(id)}</h1>
                    <p>{x.tryPrefix}<Link to="/exhibit/higgs">/exhibit/higgs</Link>{x.tryMiddle}<Link to="/timeline">{x.tryLink}</Link>{x.trySuffix}</p>
                </>}
            </section>
        </RouteShell>
    );
}
