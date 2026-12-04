import { TIMELINE_EVENTS } from '../game/data/timelineEvents.ts';
import { FIRST_YEAR, LAST_YEAR, POINTS_PER_ANSWER, QUIZZES, SPIN_YEARS, rankFor } from '../game/spin/spin.ts';
import { textIn, type SpinQuestion, type Text, type YearQuiz } from '../game/spin/quizTypes.ts';
import { CYAN_GRADIENT, GOLD_GRADIENT, PANEL_INNER, band, bold, box, center, gradientMeter, numbered, tone, truncate, wrap } from './ansi.ts';
import { bigText } from './bigText.ts';
import { fireworks, logLine, reveal, type Frame } from './effects.ts';
import { curlHint, hintLines, marker, navBar, statusBar, type ScreenContext } from './screens.ts';
import { TEXT, WEB, localizeEvent, type Lang } from './text.ts';

/**
 * Lucky Time Spin on curl: the web /spin game, with the same 41 quizzes
 * (src/game/spin). GET /spin spins the wheel, GET /spin/<year> opens that
 * year's five questions, and POST /spin/<year> with answers=… scores them.
 * The web adds the points to the traveller's museum score; curl has no
 * traveller, so nothing is saved here (and no new store is needed).
 */

export const ANSWER_COUNT = 5;
const SELECTED_BAND = { background: 54, foreground: 230 };
const SAMPLE_ANSWERS = 'answers=1,2,3,4,1';

export const spinYear = (raw: string): number | null => {
    const year = Number(raw);
    return Number.isInteger(year) && year >= FIRST_YEAR && year <= LAST_YEAR ? year : null;
};

const say = (text: Text, lang: Lang) => textIn(text, lang);
const isFuture = (year: number) => QUIZZES[year].speculative;

// ── The wheel: a reel of years that slows down and stops on the drawn one ──

const REEL_SLOTS = 9;
const REEL_STEPS = 14;

/** One reel line: nine years around `index`, the middle one lit. Gold for documented years, cyan for imagined ones. */
function reelLine(index: number): string {
    const slots = Array.from({ length: REEL_SLOTS }, (_, slot) => {
        const year = SPIN_YEARS[(index + slot - 4 + SPIN_YEARS.length * 2) % SPIN_YEARS.length];
        const color = isFuture(year) ? tone.cyan : tone.gold;
        return slot === 4 ? bold(color(`▶ ${year} ◀`)) : `  ${tone.faint(color(String(year)))}  `;
    });
    return center(slots.join(''));
}

/** The reel, decelerating: short waits first, long ones as it settles on `year` (about 1.8 s in all). */
function reel(year: number): Frame[] {
    const end = SPIN_YEARS.indexOf(year);
    const lines = Array.from({ length: REEL_STEPS + 1 }, (_, step) => ({
        line: reelLine(end - REEL_STEPS + step),
        delayMs: Math.round(30 + 220 * (step / REEL_STEPS) ** 2),
    }));
    return [{ line: center(tone.gold('▼')), delayMs: 0 }, ...lines, { line: center(tone.gold('▲')), delayMs: 120 }];
}

function introPanel(lang: Lang): string[] {
    const s = WEB[lang].spin;
    return box([
        tone.dim(s.label),
        ...wrap(s.intro, PANEL_INNER),
        tone.faint(s.rules(POINTS_PER_ANSWER)),
    ], { title: numbered(1, s.title.toUpperCase()) });
}

/** "TIME SELECTED · 2017", the year in block letters and whether it is history or an imagined future. */
function selected(quiz: YearQuiz, lang: Lang): string[] {
    const s = WEB[lang].spin;
    const tag = quiz.speculative ? tone.cyan(s.speculative) : tone.gold(s.documented);
    return [
        '',
        band(center(`⟲ ${s.selected} · ${quiz.year}`), SELECTED_BAND.background, SELECTED_BAND.foreground),
        '',
        ...bigText(String(quiz.year), quiz.speculative ? CYAN_GRADIENT : GOLD_GRADIENT).map(line => center(line)),
        '',
        ...wrap(stripTag(tag), 72).map(line => center(quiz.speculative ? tone.cyan(line) : tone.gold(line))),
        '',
    ];
}

const stripTag = (painted: string) => painted.replace(/\x1b\[[0-9;]*m/g, '');

// ── The five questions ──

/** In an imagined year, says whether a question is about real science or the museum's scenario, as the web does. */
function questionTag(question: SpinQuestion, quiz: YearQuiz, lang: Lang): string {
    if (!quiz.speculative) return '';
    const s = WEB[lang].spin;
    return question.real ? `  ${tone.green(`[${s.tagReal}]`)}` : `  ${tone.cyan(`[${s.tagScenario}]`)}`;
}

function questionLines(quiz: YearQuiz, index: number, lang: Lang): string[] {
    const question = quiz.questions[index];
    const heading = `${bold(tone.gold(WEB[lang].spin.question(index + 1, ANSWER_COUNT)))}${questionTag(question, quiz, lang)}`;
    const options = question.a.flatMap((answer, i) =>
        wrap(say(answer, lang), 68).map((line, row) => `  ${row ? '    ' : `${tone.gold(String(i + 1))} ${tone.faint('▸')} `}${line}`));
    return [...(index ? [''] : []), heading, ...wrap(say(question.q, lang), PANEL_INNER), ...options];
}

/** The museum exhibits the quiz is about, each with its path. */
function exhibitLines(quiz: YearQuiz, lang: Lang): string[] {
    const events = quiz.exhibits.map(id => TIMELINE_EVENTS.find(event => event.id === id)).filter(event => event !== undefined);
    if (!events.length) return [];
    return [
        `  ${tone.dim(TEXT[lang].spin.seeIt)}`,
        // The title gives way to the path, so long ids (gene-therapy-senses) still fit 80 columns.
        ...events.map(event => `    ${tone.amber(String(event.year))} ${marker(event)} ${truncate(localizeEvent(event, lang).title, 59 - `/exhibit/${event.id}`.length)}  ${tone.faint(`/exhibit/${event.id}`)}`),
    ];
}

function quizParts(context: ScreenContext, quiz: YearQuiz): string[] {
    const t = TEXT[context.lang].spin;
    const questions = quiz.questions.slice(0, ANSWER_COUNT).flatMap((_, i) => questionLines(quiz, i, context.lang));
    return [
        ...box(questions, { title: numbered(2, `${quiz.year} · ${ANSWER_COUNT} QUESTIONS`) }),
        ...exhibitLines(quiz, context.lang),
        '',
        ...hintLines(tone.dim(t.answer), curlHint(context, `/spin/${quiz.year}`, SAMPLE_ANSWERS)),
        `  ${tone.faint(t.example)}`,
        `  ${tone.faint(t.notSaved)}`,
    ];
}

/**
 * GET /spin (the wheel turns, `year` is the one drawn) or GET /spin/<year>
 * (`hasWheel` false: straight to that year's questions).
 */
export function spinFrames(context: ScreenContext, year: number, hasWheel: boolean): Frame[] {
    const quiz = QUIZZES[year];
    const top = [statusBar(context, `${TEXT[context.lang].place.spin} · ${year}`), '', ...introPanel(context.lang), ''];
    return [
        ...reveal(top, 0),
        ...(hasWheel ? [...reel(year), { line: `  ${tone.dim(WEB[context.lang].spin.opening)}`, delayMs: 250 }] : []),
        ...reveal(selected(quiz, context.lang), 30),
        ...reveal(quizParts(context, quiz), 12),
        ...reveal(navBar(context, 'spin'), 0),
    ];
}

// ── Scoring a POST ──

/** Five answers, 1 to 4, as "2,1,4,3,1", "2 1 4 3 1" or "21431"; null otherwise. Returned as 0-based indexes. */
export function parseAnswers(raw: string): number[] | null {
    const tokens = raw.trim().split(/[\s,;]+/).filter(Boolean);
    const picks = tokens.length === 1 && /^\d{5}$/.test(tokens[0]) ? [...tokens[0]] : tokens;
    if (picks.length !== ANSWER_COUNT || !picks.every(pick => /^[1-4]$/.test(pick))) return null;
    return picks.map(pick => Number(pick) - 1);
}

function reportPanel(quiz: YearQuiz, picks: number[], lang: Lang): string[] {
    const s = WEB[lang].spin;
    const correct = picks.filter((pick, i) => pick === quiz.questions[i].c).length;
    const score = correct * POINTS_PER_ANSWER;
    const max = ANSWER_COUNT * POINTS_PER_ANSWER;
    const rank = s.ranks[rankFor(score)];
    return box([
        `${tone.dim(s.finalScore)} ${bold(tone.gold(`${score} / ${max}`))}   ${tone.dim(s.correctCount)} ${tone.green(String(correct))}   ${tone.dim(s.wrongCount)} ${tone.red(String(ANSWER_COUNT - correct))}`,
        gradientMeter(Math.round((score / max) * 40), 40, quiz.speculative ? CYAN_GRADIENT : GOLD_GRADIENT),
        '',
        `${tone.gold('★')} ${bold(rank.title)}`,
        ...wrap(rank.note, PANEL_INNER - 2).map(line => `  ${tone.dim(line)}`),
    ], { title: numbered(1, `${s.resultsLabel} · ${quiz.year}`) });
}

/** One verdict: ✓ or ✕, the question, the traveller's answer, the right one when it differs, and the explanation. */
function verdictLines(quiz: YearQuiz, picks: number[], index: number, lang: Lang): string[] {
    const s = WEB[lang].spin;
    const question = quiz.questions[index];
    const isRight = picks[index] === question.c;
    const heading = isRight
        ? `${tone.green('✓')} ${bold(s.question(index + 1, ANSWER_COUNT))} ${tone.green(s.correct(POINTS_PER_ANSWER))}`
        : `${tone.red('✕')} ${bold(s.question(index + 1, ANSWER_COUNT))} ${tone.red(s.wrong)}`;
    // Wrapped as plain text, then coloured: escape codes would count as width.
    const answer = (label: string, choice: number) => wrap(`${label} ${choice + 1} · ${say(question.a[choice], lang)}`, PANEL_INNER - 2);
    return [
        ...(index ? [''] : []),
        heading,
        ...wrap(say(question.q, lang), PANEL_INNER - 2).map(line => `  ${line}`),
        ...answer(TEXT[lang].spin.yourAnswer, picks[index]).map(line => `  ${isRight ? tone.green(line) : tone.red(line)}`),
        ...(isRight ? [] : answer(s.rightWas, question.c).map(line => `  ${tone.green(line)}`)),
        ...wrap(say(question.x, lang), PANEL_INNER - 2).map(line => `  ${tone.dim(line)}`),
    ];
}

function resultParts(context: ScreenContext, quiz: YearQuiz, picks: number[]): string[] {
    const s = WEB[context.lang].spin;
    const verdicts = picks.flatMap((_, i) => verdictLines(quiz, picks, i, context.lang));
    return [
        ...reportPanel(quiz, picks, context.lang),
        ...box(verdicts, { title: numbered(2, 'QUESTIONS') }),
        ...box(wrap(say(quiz.about, context.lang), PANEL_INNER), { title: numbered(3, s.significance.toUpperCase()) }),
        ...exhibitLines(quiz, context.lang),
        '',
        ...hintLines(tone.dim(`${s.again} →`), curlHint(context, '/spin')),
        `  ${tone.faint(TEXT[context.lang].spin.notSaved)}`,
    ];
}

/** POST /spin/<year>: a scoring log, fireworks for a Master of Time, then the time report. */
export function spinAnswerFrames(context: ScreenContext, year: number, picks: number[]): Frame[] {
    const quiz = QUIZZES[year];
    const t = TEXT[context.lang].spin;
    const isMaster = rankFor(picks.filter((pick, i) => pick === quiz.questions[i].c).length * POINTS_PER_ANSWER) === 'master';
    return [
        { line: statusBar(context, `${TEXT[context.lang].place.spin} · ${year}`), delayMs: 0 },
        { line: '', delayMs: 0 },
        { line: logLine(`${t.reading} ${year}`), delayMs: 220 },
        { line: logLine(t.scoring), delayMs: 260 },
        { line: '', delayMs: 0 },
        ...(isMaster ? reveal(fireworks(), 70) : []),
        ...reveal(resultParts(context, quiz, picks), 15),
        ...reveal(navBar(context, 'spin'), 0),
    ];
}

/** "✕ message", wrapped under its cross. */
const errorLines = (message: string): string[] => wrap(message, 74).map((line, i) => `  ${i ? ' ' : tone.red('✕')} ${line}`);

/** A 400 for answers that are not five numbers from 1 to 4. */
export function badAnswersLines(context: ScreenContext, year: number, raw: string): string[] {
    const t = TEXT[context.lang].spin;
    const message = raw ? t.badAnswers(`"${raw.slice(0, 30)}"`) : t.noAnswers;
    // The command is not indented: with ?lang=en and a long host, two leading spaces would pass 80 columns.
    return ['', ...errorLines(message), curlHint(context, `/spin/${year}`, SAMPLE_ANSWERS), ''];
}

/** A 404 for a year the wheel does not hold, or a POST without a year. */
export function noSuchYearLines(context: ScreenContext, raw: string): string[] {
    const t = TEXT[context.lang].spin;
    const message = raw ? t.outOfRange(`"${raw.slice(0, 20)}"`) : t.spinFirst;
    return ['', ...errorLines(message), curlHint(context, '/spin'), ''];
}
