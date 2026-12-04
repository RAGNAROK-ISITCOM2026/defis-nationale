import { FUTURE_PICTURES, FUTURE_POSTER_SIZE, FUTURE_POSTER_URL } from './futurePictures';
import { PAST_PICTURE_IDS, pastPictureUrl } from './pictures';

/** An achievement's picture for cards: a past image file, or a crop of the futures poster (via CSS). */
export function AchievementPicture({ id, className = '' }: { id: string; className?: string }) {
    if (PAST_PICTURE_IDS.includes(id)) {
        return <img className={`future-thumb ${className}`} src={pastPictureUrl(id)} alt="" aria-hidden="true" />;
    }
    const rect = FUTURE_PICTURES[id];
    if (!rect) return null;
    const [x, y, w, h] = rect;
    const { w: W, h: H } = FUTURE_POSTER_SIZE;
    return <div className={`future-thumb ${className}`} aria-hidden="true" style={{
        aspectRatio: `${w} / ${h}`,
        backgroundImage: `url(${FUTURE_POSTER_URL})`,
        backgroundSize: `${(W / w) * 100}% ${(H / h) * 100}%`,
        backgroundPosition: `${(x / (W - w)) * 100}% ${(y / (H - h)) * 100}%`,
    }} />;
}
