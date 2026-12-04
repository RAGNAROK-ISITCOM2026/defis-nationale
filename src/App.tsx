import { type FormEvent, useEffect, useRef, useState } from 'react';
import { IRefPhaserGame, PhaserGame } from './PhaserGame';
import { MuseumExperience } from './game/components/MuseumExperience';
import { NeonCity } from './game/components/NeonCity';
import { Link, useLocation } from 'react-router-dom';
import { useProgress } from './game/state/progress';
import { TIMELINE_EVENTS } from './game/data/timelineEvents';
import { resumeMusic } from './game/achievements/sound';
import { useLocalize } from './i18n/content';
import { useT } from './i18n/i18n';
import { LanguageSwitch } from './i18n/LanguageSwitch';

type Phase = 'briefing' | 'access' | 'entrance' | 'opening' | 'museum';

/** The three galleries of the museum, as listed at the entrance. */
const WINGS = [
    { key: 'digital', range: '2006 — 2014', count: TIMELINE_EVENTS.filter(e => e.year <= 2014).length },
    { key: 'intelligence', range: '2016 — 2024', count: TIMELINE_EVENTS.filter(e => e.year > 2014 && e.year <= 2024).length },
    { key: 'futures', range: '2026 — 2046', count: TIMELINE_EVENTS.filter(e => e.year > 2024).length },
] as const;

function App() {
    const phaserRef = useRef<IRefPhaserGame | null>(null);
    const [phase, setPhase] = useState<Phase>('briefing');
    const [name, setName] = useState('');
    const [phrase, setPhrase] = useState('');
    const progress = useProgress();
    const s = useT();
    const localize = useLocalize();
    const ARCHIVE_TRANSMISSION = s.access.transmission;
    const { traveller, setTraveller } = progress;
    // Any page (/profile, /timeline, /exhibit/…) pauses the museum underneath it.
    const onPage = useLocation().pathname !== '/';
    const [error, setError] = useState('');
    const [transmissionText, setTransmissionText] = useState('');
    // Briefly show journal entries that friends sent through the API.
    const [remote, setRemote] = useState(progress.remoteNote);
    // The soundtrack starts with the visitor's first click or key press (browser autoplay rules).
    useEffect(() => {
        const start = () => resumeMusic();
        window.addEventListener('pointerdown', start); window.addEventListener('keydown', start);
        return () => { window.removeEventListener('pointerdown', start); window.removeEventListener('keydown', start); };
    }, []);
    useEffect(() => {
        if (!progress.remoteNote) return;
        setRemote(progress.remoteNote);
        const timer = window.setTimeout(() => setRemote(null), 5000);
        return () => window.clearTimeout(timer);
    }, [progress.remoteNote]);

    useEffect(() => {
        if (phase !== 'access') return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setTransmissionText(ARCHIVE_TRANSMISSION);
            return;
        }
        setTransmissionText('');
        let index = 0;
        const timer = window.setInterval(() => {
            index += 2;
            setTransmissionText(ARCHIVE_TRANSMISSION.slice(0, index));
            if (index >= ARCHIVE_TRANSMISSION.length) window.clearInterval(timer);
        }, 28);
        return () => window.clearInterval(timer);
    }, [phase, ARCHIVE_TRANSMISSION]);

    const beginBriefing = () => {
        setPhase('access');
        window.setTimeout(() => document.getElementById('traveller-name')?.focus(), 120);
    };

    const submitAccess = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!name.trim() || !phrase.trim()) {
            setError('required');
            return;
        }
        const identity = name.trim().replace(/\s+/g, ' ');
        // A different traveller starts with a fresh score.
        if (identity !== traveller) progress.reset();
        setTraveller(identity);
        setError('');
        setPhase('entrance');
    };

    // No time machine: the visitor simply walks through the museum doors.
    const enterMuseum = () => {
        setPhase('opening');
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.setTimeout(() => setPhase('museum'), reducedMotion ? 120 : 1300);
    };

    const displayYear = phase === 'briefing' || phase === 'access' ? '2046' : '2006 — 2046';

    return (
        <main className={`mission-shell${phase === 'museum' ? ' is-exploring' : ' is-neon'}`}>
            <div className="game-art" aria-hidden="true"><PhaserGame ref={phaserRef} /></div>
            {phase !== 'museum' && <NeonCity />}
            <div className="grain" aria-hidden="true" />
            <header className="topbar">
                <a className="wordmark" href="#top" aria-label={s.topbar.homeAria}>
                    <span className="wordmark-seal">C<span>·</span>A</span>
                    <span className="wordmark-copy">{s.topbar.wordmark}<small>{s.topbar.tagline}</small></span>
                </a>
                <div className="topbar-right">
                    <div className="topbar-status"><i /> {s.topbar.status} <span>·</span> {displayYear}</div>
                    <LanguageSwitch />
                    <Link className="profile-chip" to="/profile" aria-label={s.topbar.profileAria}><span>{(traveller || '?').charAt(0).toUpperCase()}</span>{progress.score.toLocaleString()} {s.topbar.pts}</Link>
                </div>
            </header>

            <div className="mission-content" id="top">
                {phase === 'briefing' && <section className="briefing panel neon-card" aria-labelledby="main-title">
                    <div className="eyebrow"><span className="eyebrow-line" /> {s.briefing.eyebrow}</div>
                    <h1 id="main-title">{s.briefing.title1}<br /><em>{s.briefing.title2}</em></h1>
                    <p className="intro-copy">{s.briefing.intro}</p>
                    <div className="mission-meta">
                        <div><span>{s.briefing.assignment}</span><strong>{s.briefing.assignmentValue}</strong></div>
                        <div><span>{s.briefing.window}</span><strong>2006 <b>↔</b> 2046</strong></div>
                        <div><span>{s.briefing.status}</span><strong className="status-open">{s.briefing.statusValue}</strong></div>
                    </div>
                    <button className="primary-button" onClick={beginBriefing}><span>{s.briefing.button}</span><b aria-hidden="true">↗</b></button>
                    <div className="micro-note"><span>⌁</span> {s.briefing.micro}</div>
                </section>}

                {phase === 'access' && <section className="access-card panel neon-card" aria-labelledby="access-title">
                    <div className="eyebrow"><span className="eyebrow-line" /> {s.access.eyebrow}</div>
                    <div className="briefing-copy">
                        <p className="transmission-label"><span className="signal-dot" /> {s.access.transmissionLabel} <span>00:04</span></p>
                        <p className="transmission-text" aria-label={ARCHIVE_TRANSMISSION} aria-live="polite">{transmissionText}<span className="typing-cursor" aria-hidden="true">▍</span></p>
                        <p className="transmission-byline">{s.access.byline}</p>
                    </div>
                    <div className="section-rule"><span>{s.access.rule}</span><i /></div>
                    <h2 id="access-title">{s.access.title}</h2>
                    <p className="form-hint">{s.access.hint}</p>
                    <form onSubmit={submitAccess}>
                        <label htmlFor="traveller-name">{s.access.nameLabel}</label>
                        <input id="traveller-name" autoComplete="name" maxLength={32} placeholder={s.access.namePlaceholder} value={name} onChange={e => setName(e.target.value)} />
                        <label htmlFor="access-phrase">{s.access.phraseLabel}</label>
                        <input id="access-phrase" type="password" autoComplete="off" maxLength={64} placeholder={s.access.phrasePlaceholder} value={phrase} onChange={e => setPhrase(e.target.value)} />
                        {error && <p className="form-error" role="alert">{s.access.error}</p>}
                        <button className="primary-button form-submit" type="submit"><span>{s.access.submit}</span><b aria-hidden="true">↗</b></button>
                    </form>
                    <p className="privacy-note"><span>◈</span> {s.access.privacy}</p>
                </section>}

                {phase === 'entrance' && <section className="capsule-console entrance-panel panel neon-card" aria-labelledby="entrance-title">
                    <div className="eyebrow"><span className="eyebrow-line" /> {s.entrance.eyebrow}</div>
                    <p className="capsule-welcome">{s.entrance.registered} <strong>{traveller}</strong></p>
                    <h2 id="entrance-title">{s.entrance.title1} <em>{s.entrance.title2}</em></h2>
                    <p className="capsule-copy">{s.entrance.copy}</p>
                    <ul className="entrance-wings" aria-label={s.entrance.galleriesAria}>
                        {WINGS.map((wing, i) => <li key={wing.key}><span>{String(i + 1).padStart(2, '0')}</span><strong>{s.wings[wing.key]}</strong><small>{wing.range}</small><b>{s.entrance.exhibits(wing.count)}</b></li>)}
                    </ul>
                    <div className="entrance-facts"><span>{s.entrance.achievements(TIMELINE_EVENTS.length)}</span><i>·</i><span>{s.entrance.challenges}</span><i>·</i><span>{s.entrance.guides}</span></div>
                    <button className="primary-button capsule-launch" onClick={enterMuseum}><span>{s.entrance.enter}</span><b aria-hidden="true">↗</b></button>
                    <p className="capsule-footnote"><span>◈</span> {s.entrance.footnote}</p>
                </section>}

                {phase === 'opening' && <section className="arrival-panel panel neon-card" aria-live="polite">
                    <div className="eyebrow"><span className="eyebrow-line" /> {s.opening.eyebrow}</div>
                    <div className="transit-orbit" aria-hidden="true"><i /><i /><i /></div>
                    <p className="transmission-label"><span className="signal-dot" /> {s.opening.lights}</p>
                    <h2>{s.opening.title1}<br /><em>{s.opening.title2}</em></h2>
                    <p className="capsule-copy">{s.opening.copy(traveller)}</p>
                    <div className="transit-progress"><i /></div>
                </section>}

            </div>

            {phase === 'museum' && <MuseumExperience paused={onPage} />}

            {remote && <div className="remote-toast" role="status" key={remote.at}><span>📡 {s.toast.shared}</span><strong>{(() => { const e = TIMELINE_EVENTS.find(x => x.id === remote.id); return e && localize(e).title; })()}</strong><small>{s.toast.addedBy(remote.by || s.toast.crew)}</small></div>}

            <div className="side-index" aria-hidden="true"><span>{s.chrome.collection}</span><i /><span>{s.chrome.story}</span></div>
            <footer className="bottom-bar"><span>{s.chrome.journey}</span><span>48°51′ N &nbsp; 2°21′ E</span><span>{s.chrome.scroll} <b>↓</b></span></footer>
        </main>
    );
}

export default App;
