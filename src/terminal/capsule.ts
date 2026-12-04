import { exhibitForYear } from '../game/data/exhibitLookup.ts';
import { TIMELINE_EVENTS } from '../game/data/timelineEvents.ts';
import { capsuleQuestion, type QuizChallenge } from '../game/achievements/challenges.ts';
import { eraOf } from '../game/achievements/eras.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import {
    CYAN_GRADIENT, GOLD_GRADIENT, PANEL_INNER, SCREEN_WIDTH, band, bold, box, center, numbered, padEnd, paint, tone,
    truncate, visibleWidth, wrap,
} from './ansi.ts';
import { bigText } from './bigText.ts';
import { fireworks, reveal, signalLines, type Frame } from './effects.ts';
import { ERA_STYLE, hintLines, marker, navBar, rarityPips, statusBar, type ScreenContext } from './screens.ts';

export const PRESENT_YEAR = 2026;
export const MIN_YEAR = 2006;
export const MAX_YEAR = 2046;
// One tunnel row per year jumped, within these bounds: a short jump still gets a
// tunnel, and the longest one (2026 → 2006 or 2046) shows each year exactly once.
const MIN_TUNNEL_STEPS = 8;
const MAX_TUNNEL_STEPS = 24;

export const clampYear = (year: number) => Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.round(year)));

/** Deterministic star field, so the recorded copy is identical on every run. */
function starRow(seed: number, width: number): string {
    let state = seed;
    const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
    // The first draw from a small seed is always tiny, which put a star in column 0
    // of every row; discard it.
    next();
    return Array.from({ length: width }, () => {
        const roll = next();
        if (roll < 0.05) return paint(229)('✦');
        if (roll < 0.14) return paint(250)('·');
        return roll < 0.18 ? paint(240)('.') : ' ';
    }).join('');
}

/** One tunnel line: stars, a widening wall, the year gauge (or a blank one), and its mirror. */
function tunnelLine(step: number, steps: number, year: number | null): string {
    const half = (SCREEN_WIDTH - 10) / 2;
    const wall = 5 + Math.round((step / steps) * 25);
    const glow = paint(GOLD_GRADIENT[Math.min(GOLD_GRADIENT.length - 1, Math.floor((step / steps) * GOLD_GRADIENT.length))]);
    const walls = tone.faint('░'.repeat(wall));
    const gauge = year === null ? tone.faint('║ ┈┈┈┈ ║') : glow(`║ ${year} ║`);
    return `${starRow(step * 7 + 1, half - wall)}${walls} ${gauge} ${walls}${starRow(step * 13 + 5, half - wall)}`;
}

/**
 * Tunnel rows. A short jump rounds several rows to the same year: only the first
 * of them shows it and the rest show a blank gauge, except the destination,
 * which is kept for the last row. So each year appears once, the tunnel starts
 * from the present and always ends on the destination.
 */
function tunnel(target: number): Frame[] {
    const span = Math.abs(target - PRESENT_YEAR);
    const steps = Math.min(MAX_TUNNEL_STEPS, Math.max(MIN_TUNNEL_STEPS, span));
    const years = Array.from({ length: steps + 1 }, (_, step) => Math.round(PRESENT_YEAR + ((target - PRESENT_YEAR) * step) / steps));
    const isShown = (year: number, step: number) => step === steps || (year !== years[step - 1] && year !== target);
    return years.map((year, step) => ({ line: tunnelLine(step, steps, isShown(year, step) ? year : null), delayMs: 110 }));
}

function launch(target: number): Frame[] {
    const heading = target < PRESENT_YEAR ? 'reversing into the past' : 'accelerating into the future';
    return [
        { line: '', delayMs: 0 },
        { line: `  ${tone.dim('CHRONOCAPSULE')} ${tone.faint('·')} ${tone.dim('CURRENT COORDINATE')} ${tone.gold(`${PRESENT_YEAR} · PARIS`)}`, delayMs: 300 },
        ...['3', '2', '1'].map(count => ({ line: `  ${tone.amber('▸')} ${tone.dim('time drive spooling …')} ${bold(tone.gold(count))}`, delayMs: 400 })),
        { line: `  ${bold(tone.gold('▸ ENGAGE'))} ${tone.dim(`· ${heading} · destination ${target}`)}`, delayMs: 250 },
    ];
}

function arrival(target: number, { origin }: ScreenContext): Frame[] {
    const event = exhibitForYear(target);
    const isDocumented = event.kind === 'documented';
    const accent = isDocumented ? tone.gold : tone.cyan;
    const card = box([
        bold(event.title),
        ...wrap(event.detail, 74).map(tone.dim),
        '',
        isDocumented ? tone.green('✓ documented history') : tone.cyan('◌ imagined by the 2046 curators'),
    ], { color: isDocumented ? tone.amber : tone.teal, title: accent(`${event.year} · ${event.category}`) });
    const era = eraOf({ year: target });
    return [
        { line: '', delayMs: 0 },
        { line: center(`${tone.dim('CHRONOCAPSULE')} ${tone.faint('·')} ${ERA_STYLE[era.id].title(era.name.toUpperCase())}`), delayMs: 0 },
        ...bigText(String(target), isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT).map(line => ({ line: center(line), delayMs: 60 })),
        { line: center(`${accent('◌')} ${tone.dim('ARRIVAL CONFIRMED')} ${tone.faint('·')} ${accent(`nearest exhibit: ${event.id}`)}`), delayMs: 0 },
        { line: '', delayMs: 0 },
        ...card.map(line => ({ line, delayMs: 30 })),
        ...hintLines(tone.dim('read it in full →'), `curl ${tone.amber(`${origin}/exhibit/${event.id}`)}`).map(line => ({ line, delayMs: 0 })),
        { line: '', delayMs: 0 },
    ];
}

// ── After landing: the year's records, its challenge and, at 2046, the finale ──

/** The records of the year itself, or the two nearest ones, as on the web capsule page. */
function recordsFor(year: number) {
    const here = TIMELINE_EVENTS.filter(event => event.year === year);
    return here.length ? here : [...TIMELINE_EVENTS].sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year)).slice(0, 2);
}

function recordsPanel(year: number): string[] {
    const records = recordsFor(year);
    const isHere = records[0].year === year;
    const lines = records.map(event =>
        ` ${tone.amber(String(event.year))} ${marker(event)} ${padEnd(truncate(event.title, 44), 45)}${rarityPips(event)} ${tone.faint(truncate(event.id, 19))}`);
    const note = isHere ? `${records.length} record${records.length > 1 ? 's' : ''} found in ${year}` : `nothing recorded in ${year} · the nearest records`;
    return box([tone.dim(note), ...lines], { title: numbered(1, `RECORDS · ${year}`) });
}

/**
 * The capsule challenge for a year. It is seeded by the year, so the question a
 * GET shows is the one a later POST checks; the web page rolls its own.
 */
export function capsuleChallenge(year: number): QuizChallenge | null {
    const target = clampYear(year);
    return capsuleQuestion(recordsFor(target)[0].year, target);
}

function solvedLine(year: number, wins: CrewCounts | null | undefined): string {
    if (wins === undefined) return '';
    if (wins === null) return tone.dim('the crew record is unreachable right now');
    const solved = wins[String(year)] ?? 0;
    return solved ? `${tone.green('✓')} ${tone.dim(`solved by the crew ${solved}×`)}` : tone.dim('no one in the crew has solved it yet');
}

/** The answer command inside the panel, under its label when a long origin leaves no room beside it. */
function answerHint(command: string): string[] {
    const line = `${tone.dim('answer →')} ${command}`;
    return visibleWidth(line) <= PANEL_INNER ? [line] : [tone.dim('answer →'), command];
}

function challengePanel(year: number, origin: string, wins: CrewCounts | null | undefined): string[] {
    const challenge = capsuleChallenge(year);
    if (!challenge) return [];
    const lines = [
        ...wrap(challenge.prompt, PANEL_INNER).map(bold),
        ...challenge.options.map((option, i) => `  ${tone.gold(String(i + 1))} ${tone.faint('▸')} ${truncate(option, PANEL_INNER - 6)}`),
        '',
        ...answerHint(`curl ${tone.amber(`-d "answer=1" ${origin}/capsule/${year}`)}`),
        solvedLine(year, wins),
    ].filter((line, i, all) => line !== '' || i < all.length - 1);
    return box(lines, { title: numbered(2, `CAPSULE CHALLENGE · +${challenge.points}`) });
}

// Violet band, as under the home hero: the signal comes through the same portal.
const SIGNAL_BAND = { background: 54, foreground: 230 };

function toBeContinued(): string[] {
    return [
        '',
        band(center('SIGNAL FROM ANOTHER DIMENSION'), SIGNAL_BAND.background, SIGNAL_BAND.foreground),
        '',
        center(bold('The archive’s portal points beyond our universe.')),
        '',
        ...bigText('TO BE CONTINUED', CYAN_GRADIENT).map(line => center(line)),
        '',
        center(tone.dim('Chapter II · The Multiverse')),
    ];
}

/** At 2046 the signal from another dimension breaks through noise before it clears. */
const incomingSignal = (): Frame[] => [
    { line: '', delayMs: 0 },
    ...reveal(signalLines('▒ INCOMING SIGNAL ▒', [0.7, 0.4, 0.15]), 140),
];

function landing(target: number, { origin }: ScreenContext, wins: CrewCounts | null | undefined): Frame[] {
    const isFinale = target === MAX_YEAR;
    return [
        ...reveal([...recordsPanel(target), ...challengePanel(target, origin, wins)], 20),
        ...(isFinale ? [...incomingSignal(), ...reveal(toBeContinued(), 45)] : []),
        ...reveal(navBar('capsule'), 0),
    ];
}

/**
 * The time-jump animation as a list of frames. It only ever appends lines and
 * never moves the cursor back, because the jury first reads a recorded copy:
 * redrawn frames would pile up there, while appended lines read as a tunnel.
 * `wins` is the crew's solved challenges, null when the store is unreachable.
 */
export function capsuleFrames(context: ScreenContext, requestedYear: number, wins?: CrewCounts | null): Frame[] {
    const target = clampYear(requestedYear);
    return [...launch(target), ...tunnel(target), ...arrival(target, context), ...landing(target, context, wins)];
}

/** Resolves an answer given as its number ("2") or its text, case-insensitive. */
export function pickedOption(challenge: QuizChallenge, answer: string): string | undefined {
    const wanted = answer.trim().toLowerCase();
    const byNumber = /^\d+$/.test(wanted) ? challenge.options[Number(wanted) - 1] : undefined;
    return byNumber ?? challenge.options.find(option => option.toLowerCase() === wanted);
}

export interface AnswerView { year: number; challenge: QuizChallenge; picked: string; solvedCount: number | null }

/** The verdict panel and its hints, everything under the status bar. */
function answerBody(context: ScreenContext, { year, challenge, picked, solvedCount }: AnswerView): string[] {
    const isRight = picked === challenge.answer;
    const verdict = isRight
        ? bold(tone.green(`✓ CORRECT · +${challenge.points} for the crew`))
        : `${bold(tone.red('✕ Not quite.'))} ${tone.dim('The answer was:')} ${truncate(challenge.answer, 40)}`;
    const mark = (option: string) => (option === challenge.answer ? tone.green('✓') : option === picked ? tone.red('✕') : tone.faint('·'));
    const lines = [
        verdict,
        '',
        ...wrap(challenge.prompt, PANEL_INNER).map(tone.dim),
        ...challenge.options.map((option, i) => `  ${mark(option)} ${tone.gold(String(i + 1))} ${truncate(option, PANEL_INNER - 6)}`),
        ...(solvedCount ? ['', `${tone.green('✓')} ${tone.dim(`saved to the crew record · solved ${solvedCount}×`)}`] : []),
    ];
    return [
        ...box(lines, { color: isRight ? tone.green : tone.red, title: numbered(1, `CAPSULE CHALLENGE · ${year}`) }),
        ...hintLines(tone.dim('crew score →'), `curl ${tone.amber(`${context.origin}/profile`)}`),
        ...(isRight ? [] : hintLines(tone.dim('try another year →'), `curl ${tone.amber(`${context.origin}/capsule/2012`)}`)),
        ...navBar('capsule'),
    ];
}

/**
 * The screen after `curl -d "answer=…" …/capsule/<year>`: fireworks over a
 * correct answer, a burst of static over a wrong one, then the verdict with
 * every option marked.
 */
export function answerFrames(context: ScreenContext, view: AnswerView): Frame[] {
    const isRight = view.picked === view.challenge.answer;
    const effect = isRight ? reveal(fireworks(), 70) : reveal(signalLines('✕ SIGNAL LOST ✕', [0.5, 0.2]), 120);
    return [
        ...reveal([statusBar(context, `CAPSULE · ${view.year}`), ''], 0),
        ...effect,
        { line: '', delayMs: 0 },
        ...reveal(answerBody(context, view), 25),
    ];
}
