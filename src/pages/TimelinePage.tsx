import { Link } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { ERAS, eraOf, RARITY, rarityOf } from '../game/achievements/eras';
import { useProgress } from '../game/state/progress';
import { isMilestone } from '../game/achievements/milestones';
import { useT } from '../i18n/i18n';
import { useLocalize } from '../i18n/content';
import { RouteShell } from './RouteShell';

/** /timeline — every achievement from 2006 to 2046, grouped by era. */
export function TimelinePage() {
    const { discovered } = useProgress();
    const s = useT();
    const localize = useLocalize();
    const found = Object.keys(discovered).length;
    return (
        <RouteShell route="/timeline" title={s.routes.timeline.title}>
            <section className="profile-card route-hero">
                <span className="profile-label">{s.routes.timeline.label}</span>
                <h1>2006 → 2046</h1>
                <p>{s.routes.timeline.summary(found, TIMELINE_EVENTS.length)}</p>
            </section>
            {ERAS.filter(era => TIMELINE_EVENTS.some(e => eraOf(e).id === era.id)).map(era => (
                <section key={era.id} className={`profile-card timeline-era era-${era.id}`}>
                    <h2>{s.eras[era.id].name}</h2>
                    <ol className="timeline-list">
                        {TIMELINE_EVENTS.filter(e => eraOf(e).id === era.id).map(e => {
                            const open = Boolean(discovered[e.id]);
                            const r = RARITY[rarityOf(e)];
                            return (
                                <li key={e.id} className={`era-${era.id} ${open ? 'is-found' : 'is-locked'}${isMilestone(e.id) ? ' is-milestone' : ''}`}>
                                    <span className="timeline-year">{yearText(e)}</span>
                                    <Link to={`/exhibit/${e.id}`} className="timeline-title">{open ? localize(e).title : s.routes.timeline.sealed}<small>{s.categories[e.category]}{e.kind === 'imagined' ? s.routes.timeline.imagined : ''}</small></Link>
                                    <span className="log-rarity" title={s.rarity[rarityOf(e)].label}>{Array.from({ length: 4 }, (_, i) => <i key={i} className={i < r.pips ? 'on' : ''} />)}</span>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            ))}
        </RouteShell>
    );
}
