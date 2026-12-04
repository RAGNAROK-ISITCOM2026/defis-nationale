import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { capsuleQuestion } from '../game/achievements/challenges';
import { eraOf } from '../game/achievements/eras';
import { useProgress } from '../game/state/progress';
import { useLang, useT } from '../i18n/i18n';
import { challengeText, useLocalize } from '../i18n/content';
import { RouteShell } from './RouteShell';

/** /capsule/:year — tune the capsule to a year: what happened there, and a quick challenge. */
export function CapsulePage() {
    const { year: raw = '' } = useParams();
    const year = Number(raw);
    const s = useT();
    const lang = useLang();
    const localize = useLocalize();
    const c = s.routes.capsule;
    const { discovered, challenges, recordChallenge, setDestination, destination, crew } = useProgress();
    const valid = Number.isInteger(year) && year >= 2006 && year <= 2046;
    const here = TIMELINE_EVENTS.filter(e => e.year === year);
    const nearest = here.length ? here : [...TIMELINE_EVENTS].sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year)).slice(0, 2);
    // Seeded by the year, as on the terminal (capsuleChallenge), so curl and the web ask the same question.
    const question = useMemo(() => (valid ? capsuleQuestion(nearest[0]?.year ?? year, year) : null), [valid, year]); // eslint-disable-line react-hooks/exhaustive-deps
    const crewSolved = crew?.wins[String(year)] ?? 0;
    const qid = `capsule:${year}`;
    const [picked, setPicked] = useState<string | null>(null);
    const done = challenges[qid];

    if (!valid) return <RouteShell route={`/capsule/${raw}`} title={c.title}><section className="profile-card route-hero"><span className="profile-label">{c.outLabel}</span><h1>{c.outTitle}</h1><p>{c.tryPrefix}<Link to="/capsule/2012">/capsule/2012</Link>{c.tryOr}<Link to="/capsule/2046">/capsule/2046</Link>{c.trySuffix}</p></section></RouteShell>;

    const era = eraOf({ ...TIMELINE_EVENTS[0], year });
    const text = question && challengeText(question, s, lang);
    return (
        <RouteShell route={`/capsule/${year}`} title={`${c.title} ${year}`}>
            <section className={`profile-card route-hero capsule-hero era-${era.id}`}>
                <span className="profile-label">{c.label} · {s.eras[era.id].name.toUpperCase()}</span>
                <h1>{year}</h1>
                <p>{here.length ? c.found(here.length, year) : c.nothing(year)}</p>
                <div className="capsule-actions">
                    <button className="primary-button" disabled={destination === year} onClick={() => setDestination(year)}><span>{destination === year ? c.destinationSet(year) : c.setDestination(year)}</span><b aria-hidden="true">↗</b></button>
                </div>
            </section>
            <div className="profile-columns">
                <section className="profile-card">
                    <h2>{c.records}</h2>
                    <ol className="achievement-log">
                        {nearest.map(e => <li key={e.id} className={discovered[e.id] ? 'is-found' : 'is-locked'}><span className="log-year">{yearText(e)}</span><div className="log-body"><Link to={`/exhibit/${e.id}`}><strong>{discovered[e.id] ? localize(e).title : c.sealed}</strong></Link><small>{s.categories[e.category]}</small></div><span className="log-points">{discovered[e.id] ? '✓' : '🔒'}</span></li>)}
                    </ol>
                </section>
                {question && text && <section className="profile-card capsule-quiz">
                    <h2>{c.quiz(question.points)}</h2>
                    {crewSolved > 0 && <small>✓ {c.crewSolved(crewSolved)}</small>}
                    {done ? <p className="route-empty">{done.won ? c.solved(done.points) : c.missed}</p> : <>
                        <p>{text.prompt}</p>
                        <div className="challenge-options">
                            {question.options.map(o => <button key={o} disabled={!!picked} className={picked ? (o === question.answer ? 'is-right' : o === picked ? 'is-wrong' : '') : ''}
                                onClick={() => { setPicked(o); recordChallenge(qid, o === question.answer, question.points); }}>{text.label(o)}</button>)}
                        </div>
                    </>}
                </section>}
            </div>
            {year === 2046 && <section className="profile-card capsule-tbc">
                <p className="finale-year">{c.tbcLabel}</p>
                <h2>{c.tbcTitle}</h2>
                <p className="tbc">{c.tbc}</p>
                <small>{c.tbcNext}</small>
            </section>}
        </RouteShell>
    );
}
