/**
 * Pictures for the futures wing (2026–2046), cut from one illustrated poster
 * ("The Journey of Humanity 2006 – 2046", public/assets/future/journey-2026-2046.webp).
 * Each rect is [x, y, width, height] in poster pixels (1536 × 1024) and covers only the
 * illustration of a card: the year, title and caption are left out because the
 * display already shows them.
 */
export const FUTURE_POSTER_URL = '/assets/future/journey-2026-2046.webp';
export const FUTURE_POSTER_SIZE = { w: 1536, h: 1024 };

export const FUTURE_PICTURES: Record<string, [number, number, number, number]> = {
    'doc-agent': [12, 100, 164, 218],
    'sky-taxis': [183, 100, 164, 218],
    'ai-compute': [358, 100, 178, 218],
    'mrna-cancer': [541, 100, 155, 218],
    'quantum-advantage': [706, 100, 177, 218],
    'ai-summit': [892, 100, 157, 218],
    'silent-speech': [1059, 100, 162, 218],
    'riemann': [1231, 100, 146, 218],
    'rsa-broken': [1386, 100, 138, 218],
    'bionic-touch': [12, 476, 175, 156],
    'robot-army': [197, 476, 175, 156],
    'atlantis': [382, 476, 179, 156],
    'gene-therapy-senses': [571, 476, 188, 156],
    'enhanced-humans': [769, 476, 178, 156],
    'water-energy': [957, 476, 179, 156],
    'telepathy': [1146, 476, 188, 156],
    'black-hole': [1344, 476, 180, 156],
    'ai-crisis': [12, 796, 245, 156],
    'rising-resistance': [268, 796, 247, 156],
    'another-dimension': [525, 796, 211, 156],
};
