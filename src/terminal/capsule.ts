import { exhibitForYear } from '../game/data/exhibitLookup.ts';
import { CYAN_GRADIENT, GOLD_GRADIENT, SCREEN_WIDTH, bold, box, center, paint, tone, wrap } from './ansi.ts';
import { bigText } from './bigText.ts';
import type { ScreenContext } from './screens.ts';

/** One printed line and how long to wait after it, in milliseconds. */
export interface Frame { line: string; delayMs: number }

export const PRESENT_YEAR = 2026;
export const MIN_YEAR = 2006;
export const MAX_YEAR = 2046;
const TUNNEL_STEPS = 24;

const clampYear = (year: number) => Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.round(year)));

/** Deterministic star field, so the recorded copy is identical on every run. */
function starRow(seed: number, width: number): string {
    let state = seed;
    const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: width }, () => {
        const roll = next();
        if (roll < 0.05) return paint(229)('✦');
        if (roll < 0.14) return paint(250)('·');
        return roll < 0.18 ? paint(240)('.') : ' ';
    }).join('');
}

/** One tunnel line: stars, a widening wall, the year gauge, and its mirror. */
function tunnelLine(step: number, year: number): string {
    const half = (SCREEN_WIDTH - 10) / 2;
    const wall = 5 + Math.round((step / TUNNEL_STEPS) * 25);
    const glow = paint(GOLD_GRADIENT[Math.min(GOLD_GRADIENT.length - 1, Math.floor(step / 4))]);
    const walls = tone.faint('░'.repeat(wall));
    return `${starRow(step * 7 + 1, half - wall)}${walls} ${glow(`║ ${year} ║`)} ${walls}${starRow(step * 13 + 5, half - wall)}`;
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

function arrival(target: number, { host }: ScreenContext): Frame[] {
    const event = exhibitForYear(target);
    const isDocumented = event.kind === 'documented';
    const accent = isDocumented ? tone.gold : tone.cyan;
    const card = box([
        bold(event.title),
        ...wrap(event.detail, 74).map(tone.dim),
        '',
        isDocumented ? tone.green('✓ documented history') : tone.cyan('◌ imagined by the 2046 curators'),
    ], { color: isDocumented ? tone.amber : tone.teal, title: accent(`${event.year} · ${event.category}`) });
    return [
        { line: '', delayMs: 0 },
        ...bigText(String(target), isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT).map(line => ({ line: center(line), delayMs: 60 })),
        { line: center(`${accent('◌')} ${tone.dim('ARRIVAL CONFIRMED')} ${tone.faint('·')} ${accent(`nearest exhibit: ${event.id}`)}`), delayMs: 0 },
        { line: '', delayMs: 0 },
        ...card.map(line => ({ line, delayMs: 30 })),
        { line: `  ${tone.dim('read it in full →')} curl ${tone.amber(`${host}/exhibit/${event.id}`)}`, delayMs: 0 },
        { line: '', delayMs: 0 },
    ];
}

/**
 * The time-jump animation as a list of frames. It only ever appends lines and
 * never moves the cursor back, because the jury first reads a recorded copy:
 * redrawn frames would pile up there, while appended lines read as a tunnel.
 */
export function capsuleFrames(context: ScreenContext, requestedYear: number): Frame[] {
    const target = clampYear(requestedYear);
    const tunnel = Array.from({ length: TUNNEL_STEPS + 1 }, (_, step) => {
        const year = Math.round(PRESENT_YEAR + ((target - PRESENT_YEAR) * step) / TUNNEL_STEPS);
        return { line: tunnelLine(step, year), delayMs: 110 };
    });
    return [...launch(target), ...tunnel, ...arrival(target, context)];
}
