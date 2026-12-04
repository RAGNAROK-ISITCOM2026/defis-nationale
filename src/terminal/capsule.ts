import { exhibitForYear } from '../game/data/exhibitLookup.ts';
import { CYAN_GRADIENT, GOLD_GRADIENT, SCREEN_WIDTH, bold, box, center, paint, tone, visibleWidth, wrap } from './ansi.ts';
import { bigText } from './bigText.ts';
import type { ScreenContext } from './screens.ts';

/** One printed line and how long to wait after it, in milliseconds. */
export interface Frame { line: string; delayMs: number }

export const PRESENT_YEAR = 2026;
export const MIN_YEAR = 2006;
export const MAX_YEAR = 2046;
// One tunnel row per year jumped, within these bounds: a short jump still gets a
// tunnel, and the longest one (2026 → 2006 or 2046) shows each year exactly once.
const MIN_TUNNEL_STEPS = 8;
const MAX_TUNNEL_STEPS = 24;

const clampYear = (year: number) => Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.round(year)));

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

/** The follow-up command; it drops under its label when a long host and id would pass 80 columns. */
function readInFull(host: string, id: string): string[] {
    const label = `  ${tone.dim('read it in full →')}`;
    const command = `curl ${tone.amber(`${host}/exhibit/${id}`)}`;
    return visibleWidth(`${label} ${command}`) <= SCREEN_WIDTH ? [`${label} ${command}`] : [label, `  ${command}`];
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
        ...readInFull(host, event.id).map(line => ({ line, delayMs: 0 })),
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
    return [...launch(target), ...tunnel(target), ...arrival(target, context)];
}
