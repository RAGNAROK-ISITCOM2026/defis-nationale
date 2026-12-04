import { FUTURE_PICTURES, FUTURE_POSTER_URL } from './futurePictures';

/**
 * One picture per achievement, shown inside its display frame and on its cards.
 * 2006–2024: individual images in public/assets/past/<id>.jpg.
 * 2026–2046: cut out of the futures poster (see futurePictures.ts).
 */
export const PAST_PICTURE_IDS = [
    'aws', 'iphone', 'bitcoin', 'kepler', 'higgs', 'crispr', 'gans', 'bicep2',
    'alphago', 'transformer', 'twisted-graphene', 'mrna', 'alphafold', 'jwst', 'chatgpt', 'ai-agents',
];
export const pastPictureUrl = (id: string) => `/assets/past/${id}.jpg`;
export const hasPicture = (id: string) => PAST_PICTURE_IDS.includes(id) || id in FUTURE_PICTURES;

const loaded = new Map<string, CanvasImageSource & { width: number; height: number }>();
const pending = new Map<string, Promise<void>>();

function loadImage(url: string) {
    return new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img); img.onerror = reject; img.src = url;
    });
}
let poster: Promise<HTMLImageElement> | null = null;

/** The picture if it has finished loading, otherwise null (call loadPicture first). */
export const pictureFor = (id: string) => loaded.get(id) ?? null;

/** Loads (once) the picture for an achievement. Resolves even if it fails. */
export function loadPicture(id: string): Promise<void> {
    if (loaded.has(id)) return Promise.resolve();
    const known = pending.get(id); if (known) return known;
    let job: Promise<void>;
    if (PAST_PICTURE_IDS.includes(id)) {
        job = loadImage(pastPictureUrl(id)).then(img => { loaded.set(id, img); });
    } else if (FUTURE_PICTURES[id]) {
        poster ??= loadImage(FUTURE_POSTER_URL);
        const [x, y, w, h] = FUTURE_PICTURES[id];
        job = poster.then(img => {
            const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
            c.getContext('2d')!.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
            loaded.set(id, c);
        });
    } else job = Promise.resolve();
    job = job.catch(() => undefined);
    pending.set(id, job);
    return job;
}

/**
 * Draws a picture into a box: a blurred, darkened "cover" fill behind a sharp "contain" fit,
 * so logos and wide photos both read well without being cropped.
 */
export function drawPictureInBox(ctx: CanvasRenderingContext2D, pic: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number, opts: { dim?: number; blurOnly?: boolean; boost?: number } = {}) {
    const pw = pic.width, ph = pic.height;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const cover = Math.max(w / pw, h / ph);
    ctx.filter = `blur(${opts.blurOnly ? 18 : 22}px) brightness(${opts.blurOnly ? 0.55 : 0.4})`;
    ctx.drawImage(pic, x + (w - pw * cover) / 2, y + (h - ph * cover) / 2, pw * cover, ph * cover);
    ctx.filter = 'none';
    if (!opts.blurOnly) {
        const fit = Math.min(w / pw, h / ph);
        if (opts.boost && opts.boost !== 1) ctx.filter = `brightness(${opts.boost}) saturate(1.15)`;
        ctx.drawImage(pic, x + (w - pw * fit) / 2, y + (h - ph * fit) / 2, pw * fit, ph * fit);
        ctx.filter = 'none';
    }
    if (opts.dim) { ctx.fillStyle = `rgba(0,0,0,${opts.dim})`; ctx.fillRect(x, y, w, h); }
    ctx.restore();
}
