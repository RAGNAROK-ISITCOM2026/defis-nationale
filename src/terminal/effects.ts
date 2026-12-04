import { SCREEN_WIDTH, bold, center, padEnd, paint, tone, truncate, visibleWidth, type Paint } from './ansi.ts';

/**
 * Streamed animation for the curl screens. Every effect is a list of whole
 * lines, each printed after a short wait, and nothing ever moves the cursor
 * back, for two measured reasons:
 * - the jury first reads a recorded copy of each response, where redrawn
 *   frames would pile up as escape codes, while appended lines read as text;
 * - curl writing to a terminal holds a partial line until its newline, so a
 *   bar that fills cell by cell on one line would not move anyway.
 * The final text is therefore the screen itself, plus a few log-style lines.
 */
export interface Frame { line: string; delayMs: number }

/** Prints `lines` one after another, waiting `delayMs` after each. */
export const reveal = (lines: string[], delayMs: number): Frame[] => lines.map(line => ({ line, delayMs }));

/** Total animation time of a response, for the time-budget tests. */
export const totalDelay = (frames: Frame[]): number => frames.reduce((sum, frame) => sum + frame.delayMs, 0);

const LOG_WIDTH = 66;

/** A boot-log step, e.g. "▸ decrypting record 2012/HIGGS ·········· ok", padded to one width. */
export function logLine(label: string, status = 'ok'): string {
    const text = truncate(label, LOG_WIDTH - 10);
    const dots = '·'.repeat(Math.max(2, LOG_WIDTH - 6 - visibleWidth(text) - status.length));
    return `  ${tone.amber('▸')} ${tone.dim(text)} ${tone.faint(dots)} ${bold(tone.green(status))}`;
}

/** Deterministic noise, so a recorded copy is identical on every run. */
function random(seed: number): () => number {
    let state = seed;
    const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
    // The first draw from a small seed is always tiny; discard it.
    next();
    return next;
}

const NOISE = ['▓', '▒', '░', '▚', '▞', '█', '╳'];
const GLITCH_COLORS = [54, 93, 129, 37, 45];

/**
 * One line of a broken signal: `text` centred, with a share of its characters
 * (and of the blank margin) replaced by noise. `intensity` runs from 0 to 1.
 */
export function glitchLine(text: string, seed: number, intensity: number): string {
    const roll = random(seed);
    const plain = [...padEnd(center(text), SCREEN_WIDTH)];
    return plain.map(ch => {
        const isNoise = roll() < (ch === ' ' ? intensity / 3 : intensity);
        if (!isNoise) return ch === ' ' ? ch : bold(tone.cyan(ch));
        return paint(GLITCH_COLORS[Math.floor(roll() * GLITCH_COLORS.length)])(NOISE[Math.floor(roll() * NOISE.length)]);
    }).join('').trimEnd();
}

/** A signal that clears up: the same text, less broken on each line. */
export function signalLines(text: string, steps: number[]): string[] {
    return steps.map((intensity, i) => glitchLine(text, 31 + i * 17, intensity));
}

interface Burst { x: number; y: number; radius: number; color: Paint }

// Rays per direction: [dx, dy, glyph]. dx is doubled when drawn, because a
// terminal cell is about twice as tall as it is wide.
const RAYS: [number, number, string][] = [
    [0, -1, '│'], [1, -1, '╱'], [1, 0, '─'], [1, 1, '╲'], [0, 1, '│'], [-1, 1, '╱'], [-1, 0, '─'], [-1, -1, '╲'],
];

const FIREWORK_ROWS = 11;
const BURSTS: Burst[] = [
    { x: 16, y: 5, radius: 4, color: paint(214) },
    { x: 40, y: 4, radius: 3, color: paint(45) },
    { x: 62, y: 6, radius: 4, color: paint(177) },
];

/**
 * Three fireworks over the verdict of a correct capsule answer, drawn as a
 * picture so the recorded copy shows it whole; streamed row by row, it bursts.
 */
export function fireworks(): string[] {
    const grid: string[][] = Array.from({ length: FIREWORK_ROWS }, () => Array<string>(SCREEN_WIDTH).fill(' '));
    const plot = (x: number, y: number, glyph: string) => {
        if (y >= 0 && y < FIREWORK_ROWS && x >= 0 && x < SCREEN_WIDTH) grid[y][x] = glyph;
    };
    const roll = random(97);
    for (const { x, y, radius, color } of BURSTS) {
        plot(x, y, bold(color('✺')));
        for (const [dx, dy, glyph] of RAYS) {
            for (let step = 1; step <= radius; step++) {
                const tip = step === radius;
                plot(x + dx * step * 2, y + dy * step, tip ? bold(color('✦')) : color(step === 1 ? glyph : '·'));
            }
            // A spark drifting beyond some of the tips.
            if (roll() < 0.5) plot(x + dx * (radius + 1) * 2, y + dy * (radius + 1), tone.faint('.'));
        }
    }
    return grid.map(row => row.join('').trimEnd());
}
