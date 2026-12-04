/**
 * Half-block pixel art for the curl version: each character is `▀`, its
 * foreground painting the upper pixel and its background the lower one, so an
 * 80-column line holds 80 × 2 pixels. Pure functions only; colours are xterm
 * 256-colour indices, which every current terminal renders.
 */
import { SCREEN_WIDTH } from './ansi.ts';

/** Colour of the pixel at (x, y), as an xterm 256-colour index. */
export type PixelSource = (x: number, y: number) => number;

type Rgb = readonly [number, number, number];

const ESC = '\x1b[';
const CUBE_LEVELS = [0, 95, 135, 175, 215, 255];

const nearestLevel = (value: number) =>
    CUBE_LEVELS.reduce((best, level, i) => (Math.abs(level - value) < Math.abs(CUBE_LEVELS[best] - value) ? i : best), 0);

/** Nearest colour of the xterm 6×6×6 cube. */
function rgbTo256([r, g, b]: Rgb): number {
    return 16 + 36 * nearestLevel(r) + 6 * nearestLevel(g) + nearestLevel(b);
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)) as unknown as Rgb;

/**
 * Renders `height` pixel rows (an even number) as `height / 2` text lines.
 * Colour codes are only written when they change, which keeps the response
 * small; each line ends with a full reset so nothing leaks into the next one.
 */
export function renderHalfBlocks(height: number, pixel: PixelSource, width = SCREEN_WIDTH): string[] {
    const lines: string[] = [];
    for (let y = 0; y < height; y += 2) {
        let line = '';
        let lastTop = -1;
        let lastBottom = -1;
        for (let x = 0; x < width; x++) {
            const top = pixel(x, y);
            const bottom = pixel(x, y + 1);
            if (top !== lastTop) line += `${ESC}38;5;${top}m`;
            if (bottom !== lastBottom) line += `${ESC}48;5;${bottom}m`;
            line += '▀';
            lastTop = top;
            lastBottom = bottom;
        }
        lines.push(`${line}${ESC}0m`);
    }
    return lines;
}

// ── The home hero: a time portal over the Paris skyline at dusk ─────────────

const HERO_HEIGHT = 30;
// Night → violet → warm horizon. A hand-picked ramp, because nearest-colour
// matching of a smooth gradient falls onto the grey ramp and bands badly.
const SKY_RAMP = [16, 17, 17, 18, 18, 54, 54, 55, 91, 90, 126, 162, 168, 174, 216];
const BAYER_4X4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const TOWER_X = 13;

/** Seeded generator, so the hero is identical on every request and in every recording. */
function seededRandom(seed: number): () => number {
    let state = seed;
    return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const random = seededRandom(7);
const STARS = new Map(Array.from({ length: 70 }, () => [
    `${Math.floor(random() * SCREEN_WIDTH)},${Math.floor(random() * 16)}`,
    random() > 0.5 ? 230 : 147,
] as const));
const ROOF_HEIGHTS = Array.from({ length: SCREEN_WIDTH }, (_, x) => 3 + Math.floor((Math.sin(x * 0.7) + 1) * 2 + random() * 3));

/** Ordered dithering between neighbouring ramp steps smooths the gradient. */
function sky(x: number, y: number): number {
    const position = (y / (HERO_HEIGHT - 1)) * (SKY_RAMP.length - 1);
    const step = Math.floor(position);
    const isNext = (position - step) * 16 > BAYER_4X4[y % 4][x % 4];
    return SKY_RAMP[Math.min(SKY_RAMP.length - 1, isNext ? step + 1 : step)];
}

/** Cyan core fading outwards, a gold ring that shimmers around, and an orange rim; null outside. */
function portal(x: number, y: number): number | null {
    const dx = (x - 40) / 13;
    const dy = (y - 12) / 10;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.78) return rgbTo256(mix([0, 215, 255], [40, 0, 95], Math.min(1, distance / 0.78) ** 1.5));
    if (distance < 1) return rgbTo256(mix([255, 175, 0], [255, 255, 135], (Math.sin(Math.atan2(dy, dx) * 3) + 1) / 2));
    return distance < 1.12 ? 166 : null;
}

/** Eiffel tower silhouette with its red beacon and the arch between its legs; null outside. */
function tower(x: number, y: number): number | null {
    const top = 6;
    const bottom = HERO_HEIGHT - 1;
    if (y < top) return null;
    const progress = (y - top) / (bottom - top);
    const halfWidth = 0.4 + progress * progress * 7.5;
    const isArch = y > bottom - 5 && Math.abs(x - TOWER_X) < halfWidth - 2.2;
    if (Math.abs(x - TOWER_X) > halfWidth || isArch) return null;
    return y === top ? 203 : 233;
}

/** Rooftops with a few lit windows, kept clear of the tower; null above them. */
function skyline(x: number, y: number): number | null {
    if (y < HERO_HEIGHT - ROOF_HEIGHTS[x] || Math.abs(x - TOWER_X) <= 9) return null;
    return (x * 7 + y * 3) % 11 === 0 ? 221 : 234;
}

function heroPixel(x: number, y: number): number {
    return skyline(x, y) ?? tower(x, y) ?? portal(x, y) ?? STARS.get(`${x},${y}`) ?? sky(x, y);
}

/** Built once per instance: the picture never changes between requests. */
const HERO_LINES = renderHalfBlocks(HERO_HEIGHT, heroPixel);

export function parisPortalHero(): string[] {
    return HERO_LINES;
}
