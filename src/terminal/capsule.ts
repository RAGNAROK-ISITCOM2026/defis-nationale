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
import { ERA_STYLE, curlHint, hintLines, marker, navBar, rarityPips, statusBar, type ScreenContext } from './screens.ts';
import { TEXT, WEB, localizeEvent, type Lang } from './text.ts';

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

function launch(target: number, lang: Lang): Frame[] {
    const t = TEXT[lang].capsule;
    const heading = target < PRESENT_YEAR ? t.past : t.future;
    return [
        { line: '', delayMs: 0 },
        { line: `  ${tone.dim(t.chronocapsule)} ${tone.faint('·')} ${tone.dim(t.coordinate)} ${tone.gold(`${PRESENT_YEAR} · PARIS`)}`, delayMs: 300 },
        ...['3', '2', '1'].map(count => ({ line: `  ${tone.amber('▸')} ${tone.dim(t.spooling)} ${bold(tone.gold(count))}`, delayMs: 400 })),
        { line: `  ${bold(tone.gold(t.engage))} ${tone.dim(`· ${heading} · ${t.destination} ${target}`)}`, delayMs: 250 },
    ];
}

function arrival(target: number, context: ScreenContext): Frame[] {
    const t = TEXT[context.lang].capsule;
    const event = exhibitForYear(target);
    const text = localizeEvent(event, context.lang);
    const isDocumented = event.kind === 'documented';
    const accent = isDocumented ? tone.gold : tone.cyan;
    const card = box([
        bold(text.title),
        ...wrap(text.detail, 74).map(tone.dim),
        '',
        isDocumented ? tone.green(t.documentedHistory) : tone.cyan(t.curators),
    ], { color: isDocumented ? tone.amber : tone.teal, title: accent(`${event.year} · ${WEB[context.lang].categories[event.category]}`) });
    const era = eraOf({ year: target });
    return [
        { line: '', delayMs: 0 },
        { line: center(`${tone.dim(t.chronocapsule)} ${tone.faint('·')} ${ERA_STYLE[era.id].title(WEB[context.lang].eras[era.id].name.toUpperCase())}`), delayMs: 0 },
        ...bigText(String(target), isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT).map(line => ({ line: center(line), delayMs: 60 })),
        { line: center(`${accent('◌')} ${tone.dim(t.arrival)} ${tone.faint('·')} ${accent(`${t.nearest} ${event.id}`)}`), delayMs: 0 },
        { line: '', delayMs: 0 },
        ...card.map(line => ({ line, delayMs: 30 })),
        ...hintLines(tone.dim(t.readFull), curlHint(context, `/exhibit/${event.id}`)).map(line => ({ line, delayMs: 0 })),
        { line: '', delayMs: 0 },
    ];
}

// ── After landing: the year's records, its challenge and, at 2046, the finale ──

/** The records of the year itself, or the two nearest ones, as on the web capsule page. */
function recordsFor(year: number) {
    const here = TIMELINE_EVENTS.filter(event => event.year === year);
    return here.length ? here : [...TIMELINE_EVENTS].sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year)).slice(0, 2);
}

function recordsPanel(year: number, lang: Lang): string[] {
    const t = TEXT[lang].capsule;
    const records = recordsFor(year);
    const isHere = records[0].year === year;
    const lines = records.map(event =>
        ` ${tone.amber(String(event.year))} ${marker(event)} ${padEnd(truncate(localizeEvent(event, lang).title, 44), 45)}${rarityPips(event)} ${tone.faint(truncate(event.id, 19))}`);
    const note = isHere ? t.found(records.length, year) : t.nearestRecords(year);
    return box([tone.dim(note), ...lines], { title: numbered(1, `${t.records} · ${year}`) });
}

/**
 * The capsule challenge for a year. It is seeded by the year, so the question a
 * GET shows is the one a later POST checks, and the web capsule page asks it too.
 */
export function capsuleChallenge(year: number): QuizChallenge | null {
    const target = clampYear(year);
    return capsuleQuestion(recordsFor(target)[0].year, target);
}

/**
 * The visible texts of a challenge in `lang`, as on the web (content.ts
 * challengeText): options are stored as language-neutral values (an exhibit id
 * or a category key) and shown by name.
 */
export function challengeText(challenge: QuizChallenge, lang: Lang): { prompt: string; label: (option: string) => string } {
    const web = WEB[lang];
    const titleOf = (id: string) => {
        const event = TIMELINE_EVENTS.find(candidate => candidate.id === id);
        return event ? localizeEvent(event, lang).title : id;
    };
    const title = titleOf(challenge.eventId);
    if (challenge.kind === 'first') return { prompt: web.challenge.first, label: titleOf };
    if (challenge.kind === 'field') return { prompt: web.challenge.field(title), label: option => web.categories[option as keyof typeof web.categories] ?? option };
    return { prompt: web.challenge.year(title), label: option => option };
}

function solvedLine(year: number, wins: CrewCounts | null | undefined, lang: Lang): string {
    const t = TEXT[lang].capsule;
    if (wins === undefined) return '';
    if (wins === null) return tone.dim(t.unreachable);
    const solved = wins[String(year)] ?? 0;
    return solved ? `${tone.green('✓')} ${tone.dim(t.solvedBy(solved))}` : tone.dim(t.noneSolved);
}

/**
 * The answer command inside the panel, under its label when a long origin
 * leaves no room beside it; `fits` is false when even the command alone is
 * wider than the panel (a long host with ?lang=en), and it then goes under it.
 */
function answerHint(label: string, command: string): { inside: string[]; fits: boolean } {
    const line = `${tone.dim(label)} ${command}`;
    if (visibleWidth(line) <= PANEL_INNER) return { inside: [line], fits: true };
    return visibleWidth(command) <= PANEL_INNER ? { inside: [tone.dim(label), command], fits: true } : { inside: [], fits: false };
}

function challengePanel(year: number, context: ScreenContext, wins: CrewCounts | null | undefined): string[] {
    const t = TEXT[context.lang].capsule;
    const challenge = capsuleChallenge(year);
    if (!challenge) return [];
    const { prompt, label } = challengeText(challenge, context.lang);
    const command = curlHint(context, `/capsule/${year}`, 'answer=1');
    const hint = answerHint(t.answer, command);
    const lines = [
        ...wrap(prompt, PANEL_INNER).map(bold),
        ...challenge.options.map((option, i) => `  ${tone.gold(String(i + 1))} ${tone.faint('▸')} ${truncate(label(option), PANEL_INNER - 6)}`),
        '',
        ...hint.inside,
        solvedLine(year, wins, context.lang),
    ].filter((line, i, all) => line !== '' || i < all.length - 1);
    const panel = box(lines, { title: numbered(2, `${t.challenge} · +${challenge.points}`) });
    return hint.fits ? panel : [...panel, ...hintLines(tone.dim(t.answer), command)];
}

// Violet band, as under the home hero: the signal comes through the same portal.
const SIGNAL_BAND = { background: 54, foreground: 230 };

/** What the crew's journal holds when the capsule lands: solved challenges, and stories for the 2046 finale. */
export interface CrewView { wins?: CrewCounts | null; counts?: CrewCounts | null }

/** "12 / 36 achievements recovered by the crew", under the finale as under the museum's. Empty when the journal is unreachable. */
function finaleStats(counts: CrewCounts | null | undefined, lang: Lang): string[] {
    if (!counts) return [];
    const found = TIMELINE_EVENTS.filter(event => (counts[event.id] ?? 0) > 0).length;
    return ['', center(`${bold(tone.gold(`${found} / ${TIMELINE_EVENTS.length}`))} ${tone.dim(TEXT[lang].timeline.recovered)}`)];
}

/** The 2046 finale, worded as on the web capsule page and the museum's finale. */
function toBeContinued(lang: Lang, counts: CrewCounts | null | undefined): string[] {
    const t = WEB[lang].routes.capsule;
    return [
        '',
        band(center(t.tbcLabel), SIGNAL_BAND.background, SIGNAL_BAND.foreground),
        '',
        center(bold(t.tbcTitle)),
        '',
        ...wrap(WEB[lang].finale.body, 64).map(line => center(tone.dim(line))),
        ...finaleStats(counts, lang),
        '',
        ...bigText(t.tbc, CYAN_GRADIENT).map(line => center(line)),
        '',
        center(tone.dim(t.tbcNext)),
    ];
}

/** At 2046 the signal from another dimension breaks through noise before it clears. */
const incomingSignal = (lang: Lang): Frame[] => [
    { line: '', delayMs: 0 },
    ...reveal(signalLines(TEXT[lang].capsule.incoming, [0.7, 0.4, 0.15]), 140),
];

function landing(target: number, context: ScreenContext, crew: CrewView): Frame[] {
    const isFinale = target === MAX_YEAR;
    return [
        ...reveal([...recordsPanel(target, context.lang), ...challengePanel(target, context, crew.wins)], 20),
        ...(isFinale ? [...incomingSignal(context.lang), ...reveal(toBeContinued(context.lang, crew.counts), 45)] : []),
        ...reveal(navBar(context, 'capsule'), 0),
    ];
}

/**
 * The time-jump animation as a list of frames. It only ever appends lines and
 * never moves the cursor back, because the jury first reads a recorded copy:
 * redrawn frames would pile up there, while appended lines read as a tunnel.
 * In `crew`, null means the store is unreachable and undefined that it was not read.
 */
export function capsuleFrames(context: ScreenContext, requestedYear: number, crew: CrewView = {}): Frame[] {
    const target = clampYear(requestedYear);
    return [...launch(target, context.lang), ...tunnel(target), ...arrival(target, context), ...landing(target, context, crew)];
}

/**
 * Resolves an answer given as its number ("2"), its value, or its name in
 * either language, case-insensitive.
 */
export function pickedOption(challenge: QuizChallenge, answer: string): string | undefined {
    const wanted = answer.trim().toLowerCase();
    const byNumber = /^\d+$/.test(wanted) ? challenge.options[Number(wanted) - 1] : undefined;
    const names = (option: string) => [option, challengeText(challenge, 'fr').label(option), challengeText(challenge, 'en').label(option)];
    return byNumber ?? challenge.options.find(option => names(option).some(name => name.toLowerCase() === wanted));
}

export interface AnswerView { year: number; challenge: QuizChallenge; picked: string; solvedCount: number | null }

/** The verdict panel and its hints, everything under the status bar. */
function answerBody(context: ScreenContext, { year, challenge, picked, solvedCount }: AnswerView): string[] {
    const t = TEXT[context.lang].capsule;
    const { prompt, label } = challengeText(challenge, context.lang);
    const isRight = picked === challenge.answer;
    const verdict = isRight
        ? bold(tone.green(t.correct(challenge.points)))
        : `${bold(tone.red(t.notQuite))} ${tone.dim(t.answerWas)} ${truncate(label(challenge.answer), 40)}`;
    const mark = (option: string) => (option === challenge.answer ? tone.green('✓') : option === picked ? tone.red('✕') : tone.faint('·'));
    const lines = [
        verdict,
        '',
        ...wrap(prompt, PANEL_INNER).map(tone.dim),
        ...challenge.options.map((option, i) => `  ${mark(option)} ${tone.gold(String(i + 1))} ${truncate(label(option), PANEL_INNER - 6)}`),
        ...(solvedCount ? ['', `${tone.green('✓')} ${tone.dim(t.saved(solvedCount))}`] : []),
    ];
    return [
        ...box(lines, { color: isRight ? tone.green : tone.red, title: numbered(1, `${t.challenge} · ${year}`) }),
        ...hintLines(tone.dim(t.crewScore), curlHint(context, '/profile')),
        ...(isRight ? [] : hintLines(tone.dim(t.anotherYear), curlHint(context, '/capsule/2012'))),
        ...navBar(context, 'capsule'),
    ];
}

/**
 * The screen after `curl -d "answer=…" …/capsule/<year>`: fireworks over a
 * correct answer, a burst of static over a wrong one, then the verdict with
 * every option marked.
 */
export function answerFrames(context: ScreenContext, view: AnswerView): Frame[] {
    const isRight = view.picked === view.challenge.answer;
    const effect = isRight ? reveal(fireworks(), 70) : reveal(signalLines(TEXT[context.lang].capsule.lost, [0.5, 0.2]), 120);
    return [
        ...reveal([statusBar(context, `${TEXT[context.lang].place.capsule} · ${view.year}`), ''], 0),
        ...effect,
        { line: '', delayMs: 0 },
        ...reveal(answerBody(context, view), 25),
    ];
}
