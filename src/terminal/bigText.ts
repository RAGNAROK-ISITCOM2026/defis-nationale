import { paint } from './ansi.ts';

/** Three-row block font, only the glyphs the screens need. */
const FONT: Readonly<Record<string, readonly [string, string, string]>> = {
    A: ['▄▀▄', '█▀█', '▀ ▀'], C: ['█▀▀', '█  ', '▀▀▀'], E: ['█▀▀', '█▀ ', '▀▀▀'], H: ['█ █', '█▀█', '▀ ▀'],
    I: ['█', '█', '▀'], L: ['█  ', '█  ', '▀▀▀'], N: ['█▄ █', '█ ▀█', '▀  ▀'], O: ['█▀█', '█ █', '▀▀▀'],
    R: ['█▀▄', '█▀▄', '▀ ▀'], V: ['█ █', '▀▄▀', ' ▀ '], ' ': ['  ', '  ', '  '],
    B: ['█▀▄', '█▀▄', '▀▀ '], D: ['█▀▄', '█ █', '▀▀ '], T: ['▀█▀', ' █ ', ' ▀ '], U: ['█ █', '█ █', '▀▀▀'],
    S: ['█▀▀', '▀▀█', '▀▀▀'], '–': ['  ', '▀▀', '  '], 'À': ['▄▀▄', '█▀█', '▀ ▀'],
    '0': ['█▀█', '█ █', '▀▀▀'], '1': ['▄█ ', ' █ ', '▀▀▀'], '2': ['▀▀█', '█▀▀', '▀▀▀'], '3': ['▀▀█', ' ▀█', '▀▀▀'],
    '4': ['█ █', '▀▀█', '  ▀'], '5': ['█▀▀', '▀▀█', '▀▀▀'], '6': ['█▀▀', '█▀█', '▀▀▀'], '7': ['▀▀█', '  █', '  ▀'],
    '8': ['█▀█', '█▀█', '▀▀▀'], '9': ['█▀█', '▀▀█', '▀▀▀'],
};
const BLANK: readonly [string, string, string] = [' ', ' ', ' '];

/** Renders text in the block font, sweeping the gradient from left to right. */
export function bigText(text: string, gradient: readonly number[]): string[] {
    const glyphs = [...text.toUpperCase()].map(ch => FONT[ch] ?? BLANK);
    const rows = [0, 1, 2].map(row => glyphs.map(glyph => glyph[row]).join(' '));
    const total = [...rows[0]].length;
    return rows.map(row => [...row]
        .map((ch, column) => (ch === ' ' ? ch : paint(gradient[Math.floor((column / total) * gradient.length)])(ch)))
        .join(''));
}
