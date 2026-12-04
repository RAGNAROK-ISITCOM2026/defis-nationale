import { useEffect } from 'react';
import { yearText, type TimelineEvent } from '../data/timelineEvents';
import { eraOf, RARITY, rarityOf, type EraId } from './eras';
import { useT } from '../../i18n/i18n';
import { useLocalize } from '../../i18n/content';
import { playUnlock } from './sound';
import { isMilestone, milestoneLabel } from './milestones';
import { AchievementPicture } from './AchievementPicture';
import './achievements.css';

type Props = {
    event: TimelineEvent;
    /** "unlock" plays the era's reveal animation and sound; "view" opens quietly. */
    mode: 'unlock' | 'view';
    pointsGained?: number;
    inJournal: boolean;
    onJournal: () => void;
    onClose: () => void;
};

/** Purely decorative layers that give each era its atmosphere. */
function EraEffects({ era }: { era: EraId }) {
    if (era === 'ancient') return <div className="ach-fx" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} className="ach-dust" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.6}s` }} />)}</div>;
    if (era === 'digital') return <div className="ach-fx" aria-hidden="true"><i className="ach-scanbar" /></div>;
    if (era === 'modern') return <div className="ach-fx" aria-hidden="true"><i className="ach-sheen" /></div>;
    return <div className="ach-fx" aria-hidden="true"><i className="ach-scanbar" />{Array.from({ length: 16 }, (_, i) => <i key={i} className="ach-particle" style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i % 8) * 0.45}s`, animationDuration: `${3 + (i % 4)}s` }} />)}</div>;
}

export function AchievementCard({ event: original, mode, pointsGained = 0, inJournal, onJournal, onClose }: Props) {
    const s = useT();
    const event = useLocalize()(original);
    const era = eraOf(event);
    const eraText = s.eras[era.id];
    const range = era.from < -1000 ? s.eraRange.before(era.to + 1) : era.to > 9999 ? s.eraRange.beyond(era.from) : `${era.from}–${era.to}`;
    const rarityText = s.rarity[rarityOf(event)];
    const rarity = rarityOf(event);
    const r = RARITY[rarity];
    const unlocking = mode === 'unlock';

    useEffect(() => { if (unlocking) playUnlock(era.id); }, [unlocking, era.id]);

    return (
        <div className={`ach-stage era-${era.id}${unlocking ? ' is-unlocking' : ''}`}>
            <article className={`ach-card era-${era.id} rarity-${rarity}${unlocking ? ' is-unlocking' : ''}${isMilestone(event.id) ? ' is-milestone' : ''}`} role="dialog" aria-modal="true" aria-labelledby="ach-title">
                <EraEffects era={era.id} />
                <div className="ach-body">
                    <button className="ach-close" onClick={onClose} aria-label={s.card.close}>×</button>
                    {unlocking && <p className="ach-headline"><span>{s.card.unlocked[era.id]}</span>{pointsGained > 0 && <b>+{pointsGained}</b>}</p>}
                    <p className="ach-era">{eraText.name} <i>·</i> {range} <i>·</i> {eraText.material}{milestoneLabel(event.id) && <strong className="ach-milestone">{milestoneLabel(event.id)} {s.card.landmark}</strong>}</p>
                    <AchievementPicture id={event.id} className="ach-picture" />
                    <div className="ach-heading">
                        <span className="ach-date">{yearText(event)}</span>
                        <h2 id="ach-title" className="ach-title">{event.title}</h2>
                    </div>
                    <div className="ach-rarity" aria-label={s.card.rarityAria(rarityText.label)}>
                        <span className="ach-pips" aria-hidden="true">{Array.from({ length: 4 }, (_, i) => <i key={i} className={i < r.pips ? 'on' : ''} />)}</span>
                        <b>{rarityText.label}</b><small>{rarityText.note}</small>
                    </div>
                    <p className="ach-desc">{event.description}</p>
                    {event.highlights && event.highlights.length > 0 && (
                        <ul className="ach-highlights" aria-label={s.card.highlightsAria}>
                            {event.highlights.map(h => <li key={h}>{h}</li>)}
                        </ul>
                    )}
                    <section className="ach-significance">
                        <h3>{s.card.significance}</h3>
                        <p>{event.detail}</p>
                    </section>
                    <footer className="ach-footer">
                        <span className="ach-category">{s.categories[event.category]} · {event.kind === 'imagined' ? s.card.imagined : s.card.documented}</span>
                        {event.source && (event.id === 'doc-agent'
                            ? <a href={event.source} target="_blank" rel="noreferrer" title={s.card.openAppTitle}>{s.card.openApp}</a>
                            : <a href={event.source} target="_blank" rel="noreferrer" title={event.kind === 'imagined' ? s.card.learnMoreTitle : s.card.readSourceTitle}>{event.kind === 'imagined' ? s.card.learnMore : s.card.readSource}</a>)}
                        <button className="ach-journal" disabled={inJournal} onClick={onJournal}>{inJournal ? s.card.inJournal : s.card.addJournal}</button>
                    </footer>
                    <small className="ach-help">{s.card.help}</small>
                </div>
            </article>
            {era.id === 'future' && <div className="ach-projector" aria-hidden="true"><i /></div>}
        </div>
    );
}
