/**
 * 80-column text layout and ANSI colour helpers for the curl version of the app.
 * Pure functions only: no I/O, so every screen can be tested as plain strings.
 */
export const SCREEN_WIDTH = 80;

const ESC = '\x1b[';
const ANSI_PATTERN = /\x1b\[[0-9;]*m/g;

export type Paint = (text: string) => string;

/** 256-colour foreground; resets only the foreground so nested bold survives. */
export const paint = (code: number): Paint => text => `${ESC}38;5;${code}m${text}${ESC}39m`;
export const bold: Paint = text => `${ESC}1m${text}${ESC}22m`;

/**
 * Colour roles mirror the web museum: gold for documented history, cyan for the
 * imagined future. Body text keeps the terminal's own foreground so screens stay
 * readable on light and dark terminal themes alike.
 */
export const tone = {
    ink: (text: string) => text,
    gold: paint(214),
    amber: paint(172),
    dim: paint(245),
    faint: paint(242),
    cyan: paint(37),
    teal: paint(30),
    green: paint(71),
    red: paint(167),
    link: paint(33),
} satisfies Record<string, Paint>;

export const GOLD_GRADIENT = [130, 136, 172, 178, 214, 220];
export const CYAN_GRADIENT = [30, 31, 37, 38, 44, 45];

export const stripAnsi = (text: string): string => text.replace(ANSI_PATTERN, '');
export const visibleWidth = (text: string): number => [...stripAnsi(text)].length;
export const padEnd = (text: string, width: number): string => text + ' '.repeat(Math.max(0, width - visibleWidth(text)));
export const center = (text: string, width = SCREEN_WIDTH): string =>
    ' '.repeat(Math.max(0, Math.floor((width - visibleWidth(text)) / 2))) + text;

/** Splits words longer than the width (long source URLs) so no line ever exceeds it. */
function chunkWord(word: string, width: number): string[] {
    const chunks: string[] = [];
    for (let start = 0; start < word.length; start += width) chunks.push(word.slice(start, start + width));
    return chunks;
}

/** Word-wraps uncoloured text; colour is applied by the caller after wrapping. */
export function wrap(text: string, width: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/).filter(Boolean).flatMap(w => chunkWord(w, width))) {
        if (line && line.length + 1 + word.length > width) {
            lines.push(line);
            line = word;
        } else {
            line = line ? `${line} ${word}` : word;
        }
    }
    return line ? [...lines, line] : lines;
}

export function rule(label = '', color: Paint = tone.faint): string {
    const head = label ? `── ${label} ` : '';
    return color(head + '─'.repeat(SCREEN_WIDTH - visibleWidth(head)));
}

export interface BoxOptions {
    color?: Paint;
    title?: string;
    /** Outer width including the frame; defaults to the full screen. */
    width?: number;
}

/** Usable columns inside a full-width box. */
export const PANEL_INNER = SCREEN_WIDTH - 4;
export const HALF_WIDTH = SCREEN_WIDTH / 2;

/** Rounded frame exactly `width` wide; content lines are padded to fit. */
export function box(lines: string[], { color = tone.faint, title = '', width = SCREEN_WIDTH }: BoxOptions = {}): string[] {
    const inner = width - 4;
    const top = title
        ? `${color('╭─ ')}${title}${color(` ${'─'.repeat(width - 5 - visibleWidth(title))}╮`)}`
        : color(`╭${'─'.repeat(width - 2)}╮`);
    const body = lines.map(line => `${color('│')} ${padEnd(line, inner)} ${color('│')}`);
    return [top, ...body, color(`╰${'─'.repeat(width - 2)}╯`)];
}

const SUPERSCRIPTS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

/** Panel title with its section number, e.g. "¹mission". */
export const numbered = (index: number, label: string, color: Paint = tone.gold): string =>
    `${tone.faint(SUPERSCRIPTS[index] ?? '')}${bold(color(label))}`;

export interface Panel { lines: string[]; options?: BoxOptions }

/** Two half-width panels side by side; the shorter one is padded so both frames line up. */
export function sideBySide(left: Panel, right: Panel): string[] {
    const height = Math.max(left.lines.length, right.lines.length);
    const fill = (lines: string[]) => [...lines, ...Array<string>(height - lines.length).fill('')];
    const leftBox = box(fill(left.lines), { ...left.options, width: HALF_WIDTH });
    const rightBox = box(fill(right.lines), { ...right.options, width: HALF_WIDTH });
    return leftBox.map((line, i) => line + rightBox[i]);
}

/** Cuts plain text to `width` columns, marking the cut with an ellipsis. */
export function truncate(text: string, width: number): string {
    const chars = [...text];
    return chars.length <= width ? text : `${chars.slice(0, width - 1).join('').trimEnd()}…`;
}

/**
 * A full-width line of solid colour with bold text, e.g. the home title band.
 * `text` must be plain (no colour codes) and at most SCREEN_WIDTH columns.
 */
export function band(text: string, background: number, foreground: number): string {
    return `${ESC}48;5;${background}m${bold(paint(foreground)(padEnd(text, SCREEN_WIDTH)))}${ESC}49m`;
}

/**
 * The selected-row band. The text colour is set explicitly with the background,
 * so the row stays readable on light terminal themes too; ?plain keeps only the
 * text, and the caller's ► marker still shows the selection.
 */
export function highlightRow(text: string): string {
    return `${ESC}48;5;236m${bold(paint(222)(stripAnsi(text)))}${ESC}49m`;
}

/** Horizontal bar of `filled` blocks out of `total`, used by the journal screen. */
export function meter(filled: number, total: number, fill: Paint, empty: Paint = tone.faint): string {
    const solid = Math.max(0, Math.min(total, filled));
    return fill('█'.repeat(solid)) + empty('░'.repeat(total - solid));
}

/** Like `meter`, but each filled cell takes the next colour of the gradient. */
export function gradientMeter(filled: number, total: number, gradient: readonly number[]): string {
    const solid = Math.max(0, Math.min(total, filled));
    const cells = Array.from({ length: solid }, (_, i) => paint(gradient[Math.floor((i / total) * gradient.length)])('█'));
    return cells.join('') + tone.faint('░'.repeat(total - solid));
}

const SPARK_LEVELS = [' ', '⡀', '⣀', '⣄', '⣤', '⣦', '⣶', '⣷', '⣿'];

/** One braille column whose height shows `value` against `max`; any value above 0 stays visible. */
export function sparkGlyph(value: number, max: number): string {
    if (value <= 0 || max <= 0) return SPARK_LEVELS[0];
    return SPARK_LEVELS[Math.max(1, Math.round((value / max) * (SPARK_LEVELS.length - 1)))];
}
