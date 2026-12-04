import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { useProgress } from '../game/state/progress';
import { sfx } from '../game/achievements/sound';
import { FIRST_YEAR, POINTS_PER_ANSWER, QUIZZES, SPIN_YEARS, randomYear, rankFor, shuffledOrder } from '../game/spin/spin';
import { textIn, type YearQuiz } from '../game/spin/quizTypes';
import { useLang, useT } from '../i18n/i18n';
import { TIMELINE_EVENTS } from '../game/data/timelineEvents';
import { useLocalize } from '../i18n/content';
import { RouteShell } from './RouteShell';
import '../game/spin/spin.css';

type Stage = 'idle' | 'spinning' | 'selected' | 'quiz' | 'results';
type Result = { year: number; score: number; correct: number; awarded: boolean };

const COUNT = SPIN_YEARS.length;
const SEG = 360 / COUNT;
const R = 200;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const point = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`; };
const isFuture = (year: number) => year >= 2026;

/** The wheel: one wedge per year, gold for documented years, cyan for imagined ones. */
function TimeWheel({ rotation, duration, selected, label, wheelRef }: { rotation: number; duration: number; selected: number | null; label: string; wheelRef: RefObject<SVGGElement | null> }) {
    return (
        <svg className="spin-wheel" viewBox="-230 -230 460 460" role="img" aria-label={label}>
            <defs>
                <radialGradient id="spin-hub" cx="50%" cy="40%" r="60%"><stop offset="0" stopColor="#3a2a7a" /><stop offset="1" stopColor="#0b0820" /></radialGradient>
                <filter id="spin-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            </defs>
            <circle r="222" className="spin-halo" />
            <circle r="212" className="spin-rim" />
            <g ref={wheelRef} className="spin-rotor" style={{ transform: `rotate(${rotation}deg)`, transitionDuration: `${duration}ms` }}>
                {SPIN_YEARS.map((year, i) => {
                    const mid = i * SEG;
                    const future = isFuture(year);
                    return (
                        <g key={year} className={`spin-seg ${future ? 'is-future' : 'is-past'}${i % 2 ? ' is-odd' : ''}${selected === year ? ' is-picked' : ''}`}>
                            <path d={`M0 0 L${point(mid - SEG / 2, R)} A${R} ${R} 0 0 1 ${point(mid + SEG / 2, R)} Z`} />
                            <text transform={`rotate(${mid}) translate(0 -150) rotate(-90)`} textAnchor="middle" dominantBaseline="central">{year}</text>
                            <circle cx="0" cy={-205} r="2.2" transform={`rotate(${mid})`} className="spin-bulb" />
                        </g>
                    );
                })}
            </g>
            <circle r="96" className="spin-inner-ring" />
            <circle r="78" fill="url(#spin-hub)" className="spin-hub" />
            <text className="spin-hub-year" textAnchor="middle" dominantBaseline="central" y="-4">{selected ?? '⟲'}</text>
            <text className="spin-hub-range" textAnchor="middle" y="30">2006 — 2046</text>
            <path className="spin-pointer" filter="url(#spin-glow)" d="M0 -196 L-15 -232 L15 -232 Z" />
        </svg>
    );
}

/** The museum achievements a quiz is about, each linking to its exhibit page. */
function ExhibitLinks({ ids }: { ids: string[] }) {
    const sp = useT().spin;
    const localize = useLocalize();
    const events = ids.map(id => TIMELINE_EVENTS.find(e => e.id === id)).filter(e => e !== undefined);
    return (
        <nav className="spin-exhibits" aria-label={sp.exhibits}>
            <span>{sp.exhibits}</span>
            {events.map(e => <Link key={e.id} to={`/exhibit/${e.id}`}><b>{e.year}</b> {localize(e).title}</Link>)}
        </nav>
    );
}

/** Five questions about the selected year, answered one at a time. */
function SpinQuiz({ quiz, onDone }: { quiz: YearQuiz; onDone: (score: number, correct: number) => void }) {
    const s = useT();
    const lang = useLang();
    const sp = s.spin;
    const orders = useMemo(() => quiz.questions.map(() => shuffledOrder()), [quiz]);
    const [index, setIndex] = useState(0);
    const [picked, setPicked] = useState<number | null>(null);
    const [submitted, setSubmitted] = useState(false);
    const [score, setScore] = useState(0);
    const [correct, setCorrect] = useState(0);
    const q = quiz.questions[index];
    const total = quiz.questions.length;
    const last = index + 1 === total;
    const right = submitted && picked === q.c;

    const submit = () => {
        if (picked === null || submitted) return;
        setSubmitted(true);
        if (picked === q.c) { setScore(v => v + POINTS_PER_ANSWER); setCorrect(v => v + 1); sfx.right(); } else sfx.wrong();
    };
    const next = () => {
        if (!submitted) return;
        if (last) { onDone(score, correct); return; }
        setIndex(index + 1); setPicked(null); setSubmitted(false);
    };

    // Keyboard: 1–4 pick an answer, Enter submits or moves on.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const n = Number(e.key);
            if (!submitted && n >= 1 && n <= 4) setPicked(orders[index][n - 1]);
            if (e.key === 'Enter') { e.preventDefault(); if (submitted) next(); else submit(); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    return (
        <section className={`spin-quiz ${quiz.speculative ? 'is-future' : 'is-past'}`} aria-labelledby="spin-question">
            <header className="spin-quiz-head">
                <span className="spin-quiz-year">{quiz.year}</span>
                <span className="spin-quiz-count">{sp.question(index + 1, total)}</span>
                <span className="spin-quiz-score" aria-live="polite">{sp.score} <b>{score}</b> / {total * POINTS_PER_ANSWER}</span>
            </header>
            <p className={`spin-kind ${quiz.speculative ? 'is-future' : 'is-past'}`}>{quiz.speculative ? sp.speculative : sp.documented}</p>
            <ExhibitLinks ids={quiz.exhibits} />
            <div className="spin-progress" aria-hidden="true">{quiz.questions.map((_, i) => <i key={i} className={i < index ? 'is-done' : i === index ? 'is-now' : ''} />)}</div>
            <div className="spin-question-card" key={index}>
                {quiz.speculative && <span className={`spin-tag ${q.real ? 'is-real' : 'is-scenario'}`}>{q.real ? sp.tagReal : sp.tagScenario}</span>}
                <h2 id="spin-question">{textIn(q.q, lang)}</h2>
                <div className="spin-answers" role="radiogroup" aria-label={sp.answersAria}>
                    {orders[index].map((a, pos) => {
                        const state = !submitted ? (picked === a ? 'is-picked' : '') : a === q.c ? 'is-right' : a === picked ? 'is-wrong' : 'is-dim';
                        return (
                            <button key={a} type="button" role="radio" aria-checked={picked === a} disabled={submitted} className={`spin-answer ${state}`} onClick={() => setPicked(a)}>
                                <span className="spin-answer-key">{String.fromCharCode(65 + pos)}</span>{textIn(q.a[a], lang)}
                            </button>
                        );
                    })}
                </div>
                {submitted && <div className={`spin-verdict ${right ? 'is-right' : 'is-wrong'}`} role="status">
                    <strong>{right ? sp.correct(POINTS_PER_ANSWER) : sp.wrong}</strong>
                    {!right && <span className="spin-rightwas">{sp.rightWas} <b>{textIn(q.a[q.c], lang)}</b></span>}
                    <p>{textIn(q.x, lang)}</p>
                </div>}
                <div className="spin-actions">
                    {!submitted
                        ? <button type="button" className="spin-primary" disabled={picked === null} onClick={submit}>{sp.submit}</button>
                        : <button type="button" className="spin-primary" onClick={next}>{last ? sp.finish : sp.next} <b aria-hidden="true">→</b></button>}
                </div>
            </div>
        </section>
    );
}

/** /spin — Lucky Time Spin: a wheel of years, then a five-question quiz on the year it lands on. */
export function SpinPage() {
    const s = useT();
    const lang = useLang();
    const sp = s.spin;
    const { challenges, recordChallenge } = useProgress();
    const [stage, setStage] = useState<Stage>('idle');
    const [year, setYear] = useState<number | null>(null);
    const [rotation, setRotation] = useState(0);
    const [duration, setDuration] = useState(0);
    const [round, setRound] = useState(0);
    const [result, setResult] = useState<Result | null>(null);
    const wheelRef = useRef<SVGGElement>(null);
    const timers = useRef<number[]>([]);

    useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), []);

    // Tick each time a year passes under the pointer, like a real prize wheel.
    useEffect(() => {
        if (stage !== 'spinning') return;
        let frame = 0, lastIndex = -1, lastTick = 0;
        const loop = (now: number) => {
            const el = wheelRef.current;
            if (el) {
                const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
                const angle = (Math.atan2(m.b, m.a) * 180) / Math.PI;
                const index = ((Math.round(-angle / SEG) % COUNT) + COUNT) % COUNT;
                if (index !== lastIndex) { lastIndex = index; if (now - lastTick > 45) { lastTick = now; sfx.tick(false); } }
            }
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(frame);
    }, [stage]);

    const busy = stage === 'spinning' || stage === 'selected' || stage === 'quiz';

    const spin = () => {
        if (busy) return;
        const picked = randomYear();
        const fast = reducedMotion();
        const ms = fast ? 900 : 5200 + Math.floor(Math.random() * 1200);
        const turns = fast ? 1 : 5 + Math.floor(Math.random() * 3);
        const base = rotation + turns * 360;
        // Land so the chosen year's wedge sits under the pointer, slightly off-centre so it feels natural.
        const target = -(picked - FIRST_YEAR) * SEG;
        const delta = (((target - base) % 360) + 360) % 360;
        const jitter = (Math.random() - 0.5) * SEG * 0.6;
        setResult(null);
        setYear(picked);
        setDuration(ms);
        setRotation(base + delta + jitter);
        setStage('spinning');
        timers.current.push(window.setTimeout(() => {
            setStage('selected');
            sfx.rift();
            timers.current.push(window.setTimeout(() => { setRound(r => r + 1); setStage('quiz'); sfx.challenge(); }, fast ? 900 : 2400));
        }, ms + 80));
    };

    const finish = (score: number, correct: number) => {
        if (year === null) return;
        const id = `spin:${year}`;
        // Each year adds to the museum score once (the first time it earns points).
        const awarded = score > 0 && !challenges[id];
        if (awarded) recordChallenge(id, true, score);
        setResult({ year, score, correct, awarded });
        setStage('results');
        if (score >= 40) sfx.finale(); else if (score >= 20) sfx.right(); else sfx.wrong();
    };

    const quiz = year !== null ? QUIZZES[year] : null;
    const rank = result ? sp.ranks[rankFor(result.score)] : null;

    return (
        <RouteShell route="/spin" title={sp.title}>
            <div className={`spin-stage stage-${stage}`}>
                {(stage === 'idle' || stage === 'spinning' || stage === 'selected') && <section className="spin-machine profile-card">
                    <div className="spin-copy">
                        <span className="profile-label">{sp.label}</span>
                        <h1>{sp.heading1} <em>{sp.heading2}</em></h1>
                        <p>{sp.intro}</p>
                        <p className="spin-rules">{sp.rules(POINTS_PER_ANSWER)}</p>
                        <ul className="spin-legend"><li className="is-past">{sp.legendPast}</li><li className="is-future">{sp.legendFuture}</li></ul>
                        <button type="button" className="primary-button spin-launch" disabled={busy} onClick={spin}>
                            <span>{stage === 'idle' ? sp.button : sp.spinning}</span><b aria-hidden="true">⟲</b>
                        </button>
                    </div>
                    <div className="spin-wheel-wrap">
                        <TimeWheel rotation={rotation} duration={duration} selected={stage === 'selected' ? year : null} label={sp.wheelAria} wheelRef={wheelRef} />
                    </div>
                </section>}

                {stage === 'selected' && year !== null && <div className={`spin-announce ${isFuture(year) ? 'is-future' : 'is-past'}`} role="alert" aria-label={sp.selectedLive(year)}>
                    <span className="spin-announce-label">{sp.selected}</span>
                    <strong>{year}</strong>
                    <small>{sp.opening}</small>
                    <i className="spin-announce-ring" aria-hidden="true" />
                </div>}

                {stage === 'quiz' && quiz && <SpinQuiz key={`${quiz.year}-${round}`} quiz={quiz} onDone={finish} />}

                {stage === 'results' && result && rank && quiz && <section className={`spin-results profile-card ${quiz.speculative ? 'is-future' : 'is-past'}`} aria-labelledby="spin-results-title">
                    <span className="profile-label">{sp.resultsLabel} · {result.year}</span>
                    <h1 id="spin-results-title">{rank.title}</h1>
                    <p className="spin-rank-note">{rank.note}</p>
                    <div className="spin-stats">
                        <div><span>{sp.finalScore}</span><strong>{result.score}<i>/50</i></strong></div>
                        <div><span>{sp.correctCount}</span><strong>{result.correct}</strong></div>
                        <div><span>{sp.wrongCount}</span><strong>{quiz.questions.length - result.correct}</strong></div>
                    </div>
                    <p className={`spin-kind ${quiz.speculative ? 'is-future' : 'is-past'}`}>{quiz.speculative ? sp.speculative : sp.documented}</p>
                    <h2>{sp.significance}</h2>
                    <p className="spin-about">{textIn(quiz.about, lang)}</p>
                    <ExhibitLinks ids={quiz.exhibits} />
                    <p className="spin-award">{result.awarded ? sp.awarded(result.score) : result.score > 0 ? sp.alreadyCounted : ''}</p>
                    <div className="spin-result-actions">
                        <button type="button" className="primary-button spin-launch" onClick={spin}><span>{sp.again}</span><b aria-hidden="true">⟲</b></button>
                        <Link className="spin-secondary" to="/">{sp.back}</Link>
                    </div>
                </section>}
            </div>
        </RouteShell>
    );
}
