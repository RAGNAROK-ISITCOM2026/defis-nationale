import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { POINTS, RANKS, useProgress } from '../game/state/progress';
import { eraOf, RARITY, rarityOf } from '../game/achievements/eras';
import { localeOf, useLang, useT } from '../i18n/i18n';
import { useLocalize } from '../i18n/content';
import { LanguageSwitch } from '../i18n/LanguageSwitch';

const minutesSince = (t: number) => Math.max(1, Math.round((Date.now() - t) / 60000));

/** /profile — the traveller's score, rank and discovery log, shown over the paused game. */
export function ProfilePage() {
    const p = useProgress();
    const navigate = useNavigate();
    const s = useT();
    const locale = localeOf(useLang());
    const localize = useLocalize();
    const x = s.routes.profile;
    const rankName = (title: string) => s.ranks[title] ?? title;
    const clock = (t: number) => new Date(t).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    const found = Object.keys(p.discovered).length;
    const completeCategories = p.categoryProgress.filter(c => c.found === c.total).length;
    const rankIndex = RANKS.findIndex(r => r.title === p.rank.title);
    const floor = RANKS[rankIndex].min;
    const toNext = p.rank.next ? Math.min(100, ((p.score - floor) / (p.rank.next.min - floor)) * 100) : 100;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') navigate('/'); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [navigate]);

    return (
        <div className="profile-page" role="dialog" aria-modal="true" aria-labelledby="profile-title">
            <div className="profile-inner">
                <header className="profile-head">
                    <Link to="/" className="profile-back">{s.routes.back}</Link>
                    <LanguageSwitch />
                    <span className="profile-route">/profile</span>
                </header>

                {!p.traveller ? (
                    <section className="profile-card profile-empty">
                        <h1 id="profile-title">{x.noTraveller}</h1>
                        <p>{x.noTravellerCopy}</p>
                        <Link className="primary-button" to="/"><span>{x.start}</span><b aria-hidden="true">↗</b></Link>
                    </section>
                ) : (<>
                    <section className="profile-card profile-identity">
                        <div className="profile-avatar" aria-hidden="true">{p.traveller.charAt(0).toUpperCase()}</div>
                        <div className="profile-who">
                            <span className="profile-label">{x.traveller}</span>
                            <h1 id="profile-title">{p.traveller}</h1>
                            <p className="profile-rank">{rankName(p.rank.title)}</p>
                            <p className="profile-sub">{x.expedition(p.destination, minutesSince(p.startedAt))}</p>
                        </div>
                        <div className="profile-score">
                            <span className="profile-label">{x.total}</span>
                            <strong>{p.score.toLocaleString(locale)}</strong>
                            <div className="rank-bar"><i style={{ width: `${toNext}%` }} /></div>
                            <small>{p.rank.next ? x.toNext((p.rank.next.min - p.score).toLocaleString(locale), rankName(p.rank.next.title)) : x.top}</small>
                        </div>
                    </section>

                    <section className="profile-stats">
                        <div className="profile-card"><span className="profile-label">{x.discovered}</span><strong>{found}<i>/{TIMELINE_EVENTS.length}</i></strong></div>
                        <div className="profile-card"><span className="profile-label">{x.inJournal}</span><strong>{p.journal.length}</strong></div>
                        <div className="profile-card"><span className="profile-label">{x.won}</span><strong>{Object.values(p.challenges).filter(c => c.won).length}<i>/{Object.keys(p.challenges).length}</i></strong></div>
                        <div className="profile-card"><span className="profile-label">{x.wings}</span><strong>{completeCategories}<i>/{p.categoryProgress.length}</i></strong></div>
                    </section>

                    <div className="profile-columns">
                        <section className="profile-card">
                            <h2>{x.fields}</h2>
                            {p.categoryProgress.map(c => (
                                <div key={c.category} className={`cat-row${c.found === c.total ? ' is-done' : ''}`}>
                                    <div><span>{s.categories[c.category]}</span><b>{c.found}/{c.total}{c.found === c.total ? ` · +${POINTS.categoryComplete}` : ''}</b></div>
                                    <div className="cat-bar"><i style={{ width: `${(c.found / c.total) * 100}%` }} /></div>
                                </div>
                            ))}
                            <h2 className="points-title">{x.howTo}</h2>
                            <ul className="points-guide">
                                <li><b>+{POINTS.discovery}</b> {x.earnDiscover}</li>
                                <li><b>+{POINTS.journal}</b> {x.earnJournal}</li>
                                <li><b>+100–200</b> {x.earnChallenge}</li>
                                <li><b>+{POINTS.categoryComplete}</b> {x.earnField}</li>
                                <li><b>+{POINTS.allComplete}</b> {x.earnAll(TIMELINE_EVENTS.length)}</li>
                            </ul>
                        </section>

                        <section className="profile-card">
                            <h2>{x.log}</h2>
                            <ol className="achievement-log">
                                {TIMELINE_EVENTS.map(e => {
                                    const at = p.discovered[e.id];
                                    const rarity = s.rarity[rarityOf(e)].label;
                                    const eraName = s.eras[eraOf(e).id].name;
                                    const category = s.categories[e.category];
                                    return (
                                        <li key={e.id} className={`era-${eraOf(e).id} ${at ? 'is-found' : 'is-locked'}`}>
                                            <span className="log-year">{yearText(e)}</span>
                                            <div className="log-body">
                                                <strong>{at ? localize(e).title : x.undiscovered}</strong>
                                                <span className="log-rarity" title={`${rarity} · ${eraName}`}>{Array.from({ length: 4 }, (_, i) => <i key={i} className={i < RARITY[rarityOf(e)].pips ? 'on' : ''} />)}<em>{rarity} · {eraName}</em></span>
                                                <small>{at ? `${category} · ${x.foundAt(clock(at))}${p.journal.includes(e.id) ? x.inJournalNote : ''}` : `${category} · ${x.walk}`}</small>
                                            </div>
                                            <span className="log-points">{at ? `+${POINTS.discovery}` : '🔒'}</span>
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>
                    </div>
                </>)}
            </div>
        </div>
    );
}
