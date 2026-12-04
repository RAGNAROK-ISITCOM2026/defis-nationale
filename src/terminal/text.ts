import type { Category, TimelineEvent } from '../game/data/timelineEvents.ts';
import { en as webEn, type Strings } from '../i18n/en.ts';
import { fr as webFr } from '../i18n/fr.ts';
import { EVENTS_FR } from '../i18n/content.fr.ts';

/**
 * The terminal's two languages. French is the default because the challenge
 * is French; `?lang=en` switches to English. Achievement texts, eras, rarity,
 * categories, ranks, quiz prompts and the finale come from the website's own
 * translations (src/i18n), so both sides always say the same thing; only the
 * terminal's own labels live here. Those i18n files hold plain data and
 * type-only imports, which the unbundled middleware can load. content.ts
 * cannot be reused here because it imports React, hence `localizeEvent` below.
 */
export type Lang = 'fr' | 'en';

export const langFrom = (url: URL): Lang => (url.searchParams.get('lang')?.toLowerCase() === 'en' ? 'en' : 'fr');

/** The website's strings for a language: eras, rarity, categories, ranks, quiz and finale texts. */
export const WEB: Record<Lang, Strings> = { fr: webFr, en: webEn };

/** Number formatting for scores, e.g. "1 250" in French and "1,250" in English. */
export const LOCALE: Record<Lang, string> = { fr: 'fr-FR', en: 'en-GB' };

/** The exhibit's visible texts in `lang`. Keep the original object for lookups: this returns a copy. */
export function localizeEvent(event: TimelineEvent, lang: Lang): TimelineEvent {
    const text = lang === 'fr' ? EVENTS_FR[event.id] : undefined;
    return text ? { ...event, ...text, highlights: text.highlights ?? event.highlights } : event;
}

const EN = {
    livingMuseum: 'living museum',
    place: { timeline: 'TIMELINE', journal: 'JOURNAL', profile: 'PROFILE', exhibit: 'EXHIBIT', capsule: 'CAPSULE', spin: 'TIME SPIN', notFound: 'NOT FOUND' },
    langSwitch: { query: '', label: 'en français' },
    commands: {
        title: 'COMMANDS', cmd: 'CMD', what: 'WHAT',
        timeline: 'the whole timeline', exhibit: 'one exhibit, up close', journal: 'the crew\'s shared journal',
        collect: 'collect a story', capsule: 'engage the time drive', spin: 'spin the wheel of time', profile: 'the crew\'s score and rank',
        plain: 'any screen, without colours',
    },
    home: {
        caption: 'PARIS 2026 · the portal is open · twenty years back, twenty forward',
        mission: ['History is', 'still happening.',
            'A living museum of human achievement: twenty years back, twenty forward.',
            'Collect its stories into one journal, shared by curl and the 3D museum.'],
    },
    timeline: {
        title: (n: number) => `THE LIVING TIMELINE · 2006 ↔ 2046 · ${n} EXHIBITS`,
        legend: { documented: 'documented', imagined: 'imagined', here: 'Paris 2026', journal: 'journal', rarity: 'rarity', landmark: 'landmark' },
        recovered: 'achievements recovered by the crew',
        header: { year: 'YEAR', category: 'CATEGORY', title: 'TITLE', rare: 'RARE' },
        youAreHere: '►2026 ▲ YOU ARE HERE · Paris 2026, the night of the Nuit de l\'Info',
        readOne: 'read one →', idOrYear: '(an id or a year)',
        short: { 'TECHNOLOGY & AI': 'TECHNOLOGY', 'MEDICINE & BIOTECH': 'MEDICINE', 'SPACE & ASTRONOMY': 'SPACE', PHYSICS: 'PHYSICS', FUTURES: 'FUTURES' } as Record<Category, string>,
    },
    notFound: { nothing: 'Nothing is archived at', answers: 'The archive answers these commands:' },
    exhibit: {
        quote: (text: string) => `“${text}”`,
        exhibit: 'EXHIBIT', era: 'ERA', documented: '✓ DOCUMENTED', imagined: '◌ IMAGINED', gallery: 'GALLERY',
        galleries: [['Digital Dawn gallery', 'first room'], ['Intelligence Age gallery', 'second room'], ['Futures wing', 'last room']] as [string, string][],
        source: 'SOURCE', curators: '◌ imagined by the 2046 curators', learnMore: '· learn more:',
        journal: 'JOURNAL', unreachable: 'the crew journal is unreachable right now', collectedBy: 'collected by',
        travellers: (n: number) => (n === 1 ? '1 traveller' : `${n} travellers`),
        collect: 'COLLECT',
        locating: (index: string, total: number, gallery: string) => `locating exhibit ${index} / ${total} · ${gallery}`,
        decrypting: (record: string) => `decrypting record ${record}`,
        projecting: 'projecting the hologram', online: 'online',
    },
    journal: {
        archived: (when: string) => `★  ARCHIVED · ${when} UTC  ★`,
        stampLine: (id: string, count: number) => `exhibit ${id} · collection #${count}`,
        documented: 'documented', imagined: 'imagined  ',
        storiesFound: 'stories found', collections: (n: number) => `${n} collections · curl + 3D museum`,
        topStory: 'top story', noStory: 'no story collected yet',
        progress: 'PROGRESS', byWing: 'BY WING', collected: 'COLLECTED',
        header: { year: 'YEAR', title: 'TITLE', collected: 'COLLECTED' },
        justStamped: (count: number) => `just stamped · collection #${count}`,
        empty: 'The journal is still empty. Be the first:',
        missing: (n: number) => `STILL IN THE ARCHIVE · ${n}`, allFound: 'Every story is in the journal ✦',
        unreachable: 'The crew journal is unreachable right now. Try again in a moment.',
        alsoMuseum: 'also in the 3D museum →', collect: 'collect →',
        verifying: (id: string) => `verifying exhibit ${id}`, inking: 'inking the archive stamp',
    },
    capsule: {
        chronocapsule: 'CHRONOCAPSULE', coordinate: 'CURRENT COORDINATE', spooling: 'time drive spooling …', engage: '▸ ENGAGE',
        past: 'reversing into the past', future: 'accelerating into the future', destination: 'destination',
        arrival: 'ARRIVAL CONFIRMED', nearest: 'nearest exhibit:',
        documentedHistory: '✓ documented history', curators: '◌ imagined by the 2046 curators', readFull: 'read it in full →',
        found: (n: number, year: number) => `${n} record${n > 1 ? 's' : ''} found in ${year}`,
        nearestRecords: (year: number) => `nothing recorded in ${year} · the nearest records`,
        records: 'RECORDS', challenge: 'CAPSULE CHALLENGE', answer: 'answer →',
        unreachable: 'the crew record is unreachable right now',
        solvedBy: (n: number) => `solved by the crew ${n}×`, noneSolved: 'no one in the crew has solved it yet',
        incoming: '▒ INCOMING SIGNAL ▒', lost: '✕ SIGNAL LOST ✕',
        correct: (points: number) => `✓ CORRECT · +${points} for the crew`, notQuite: '✕ Not quite.', answerWas: 'The answer was:',
        saved: (n: number) => `saved to the crew record · solved ${n}×`,
        crewScore: 'crew score →', anotherYear: 'try another year →',
    },
    profile: {
        crew: 'THE CREW', everyone: 'every curl and every museum visit', pts: 'pts',
        toNext: (points: string, rank: string) => `${points} pts to ${rank}`, highest: 'highest rank reached',
        traveller: 'TRAVELLER', total: 'TOTAL SCORE', stats: 'STATS', fields: 'FIELDS OF DISCOVERY', earn: 'HOW TO EARN POINTS',
        discovered: 'DISCOVERED', inJournal: 'IN JOURNAL', challenges: 'CHALLENGES', fieldsDone: 'FIELDS',
        newStory: 'a new story reaches the shared journal', journalPart: (discovery: number, journal: number) => `(${discovery} + ${journal} journal)`,
        solvedYear: 'a capsule year whose challenge the crew solved', wholeField: 'a whole field of discovery completed',
        allStories: (n: number) => `all ${n} stories collected`,
        unreachable: 'The crew record is unreachable right now. Try again in a moment.', profile: 'PROFILE',
        collect: 'collect →', solve: 'solve   →',
    },
    errors: {
        noExhibit: (token: string) => `No exhibit called ${token}. Use an id or a year:`,
        unsaved: (what: string) => `The journal could not be reached, so ${what}. Please try again.`,
        nothingSaved: 'nothing was saved', answerNotSaved: 'your answer was not saved',
        notAChoice: (answer: string) => `${answer} is not one of the choices.`, sendAnswer: 'Send an answer.', pickNumber: 'Pick a number:',
        onlyPost: 'Only /journal, /capsule and /spin accept -d. Try:',
    },
    spin: {
        answer: 'your five answers, in order →', yourAnswer: 'your answer:', example: 'one number per question, from 1 to 4',
        badAnswers: (got: string) => `${got} is not five answers. Send one number from 1 to 4 per question, in order:`,
        noAnswers: 'Send your five answers, one number from 1 to 4 per question, in order:',
        outOfRange: (year: string) => `The wheel only holds 2006 to 2046, not ${year}.`,
        scoring: 'scoring your answers', reading: 'reading the archive of', notSaved: 'played for fun on curl: nothing is saved',
        seeIt: 'see it in the museum →', spinFirst: 'Spin the wheel first, then answer with the year it picks:',
    },
};

export type TerminalText = typeof EN;

const FR: TerminalText = {
    livingMuseum: 'musée vivant',
    place: { timeline: 'FRISE', journal: 'JOURNAL', profile: 'PROFIL', exhibit: 'PIÈCE', capsule: 'CAPSULE', spin: 'ROUE DU TEMPS', notFound: 'INTROUVABLE' },
    langSwitch: { query: 'lang=en', label: 'in English' },
    commands: {
        title: 'COMMANDES', cmd: 'CMD', what: 'QUOI',
        timeline: 'toute la frise', exhibit: 'une pièce, de près', journal: 'le journal partagé de l’équipage',
        collect: 'collecter une histoire', capsule: 'lancer la machine temporelle', spin: 'la roue du temps', profile: 'score et rang de l’équipage',
        plain: 'tout écran, sans couleurs',
    },
    home: {
        caption: 'PARIS 2026 · le portail est ouvert · vingt ans en arrière, vingt en avant',
        mission: ['L’histoire', 's’écrit encore.',
            'Un musée vivant du progrès humain : vingt ans en arrière, vingt en avant.',
            'Collectez ses histoires dans un journal partagé par curl et le musée 3D.'],
    },
    timeline: {
        title: (n: number) => `LA FRISE VIVANTE · 2006 ↔ 2046 · ${n} PIÈCES`,
        legend: { documented: 'documenté', imagined: 'imaginé', here: 'Paris 2026', journal: 'journal', rarity: 'rareté', landmark: 'repère' },
        recovered: 'accomplissements retrouvés par l’équipage',
        header: { year: 'ANNÉE', category: 'DOMAINE', title: 'TITRE', rare: 'RARE' },
        youAreHere: '►2026 ▲ VOUS ÊTES ICI · Paris 2026, la nuit de la Nuit de l’Info',
        readOne: 'en lire une →', idOrYear: '(un id ou une année)',
        short: { 'TECHNOLOGY & AI': 'TECH & IA', 'MEDICINE & BIOTECH': 'MÉDECINE', 'SPACE & ASTRONOMY': 'ESPACE', PHYSICS: 'PHYSIQUE', FUTURES: 'FUTURS' },
    },
    notFound: { nothing: 'Rien n’est archivé à', answers: 'L’archive répond à ces commandes :' },
    exhibit: {
        quote: (text: string) => `« ${text} »`,
        exhibit: 'PIÈCE', era: 'ÈRE', documented: '✓ DOCUMENTÉ', imagined: '◌ IMAGINÉ', gallery: 'GALERIE',
        galleries: [['L’Aube numérique', 'première salle'], ['L’Ère de l’intelligence', 'deuxième salle'], ['L’Aile des futurs', 'dernière salle']],
        source: 'SOURCE', curators: '◌ imaginé par les conservateurs de 2046', learnMore: '· en savoir plus :',
        journal: 'JOURNAL', unreachable: 'le journal de l’équipage est injoignable', collectedBy: 'collecté par',
        travellers: (n: number) => (n <= 1 ? `${n} voyageur` : `${n} voyageurs`),
        collect: 'COLLECTER',
        locating: (index: string, total: number, gallery: string) => `localisation de la pièce ${index} / ${total} · ${gallery}`,
        decrypting: (record: string) => `déchiffrement de l’archive ${record}`,
        projecting: 'projection de l’hologramme', online: 'en ligne',
    },
    journal: {
        archived: (when: string) => `★  ARCHIVÉ · ${when} UTC  ★`,
        stampLine: (id: string, count: number) => `pièce ${id} · collecte n° ${count}`,
        documented: 'documenté', imagined: 'imaginé  ',
        storiesFound: 'histoires', collections: (n: number) => `${n} collectes · curl + musée 3D`,
        topStory: 'en tête', noStory: 'aucune histoire collectée',
        progress: 'PROGRESSION', byWing: 'PAR AILE', collected: 'COLLECTÉES',
        header: { year: 'AN', title: 'TITRE', collected: 'COLLECTES' },
        justStamped: (count: number) => `tout juste tamponnée · collecte n° ${count}`,
        empty: 'Le journal est encore vide. Soyez le premier :',
        missing: (n: number) => `ENCORE DANS L’ARCHIVE · ${n}`, allFound: 'Toutes les histoires sont dans le journal ✦',
        unreachable: 'Le journal de l’équipage est injoignable pour le moment. Réessayez bientôt.',
        alsoMuseum: 'aussi dans le musée 3D →', collect: 'collecter →',
        verifying: (id: string) => `vérification de la pièce ${id}`, inking: 'encrage du tampon de l’archive',
    },
    capsule: {
        chronocapsule: 'CHRONOCAPSULE', coordinate: 'COORDONNÉE ACTUELLE', spooling: 'moteur temporel en charge …', engage: '▸ DÉPART',
        past: 'marche arrière vers le passé', future: 'accélération vers le futur', destination: 'destination',
        arrival: 'ARRIVÉE CONFIRMÉE', nearest: 'pièce la plus proche :',
        documentedHistory: '✓ histoire documentée', curators: '◌ imaginé par les conservateurs de 2046', readFull: 'la lire en entier →',
        found: (n: number, year: number) => `${n} archive${n > 1 ? 's' : ''} trouvée${n > 1 ? 's' : ''} en ${year}`,
        nearestRecords: (year: number) => `rien d’archivé en ${year} · les archives les plus proches`,
        records: 'ARCHIVES', challenge: 'DÉFI DE LA CAPSULE', answer: 'répondre →',
        unreachable: 'le registre de l’équipage est injoignable',
        solvedBy: (n: number) => `réussi par l’équipage ${n}×`, noneSolved: 'personne dans l’équipage ne l’a encore réussi',
        incoming: '▒ SIGNAL ENTRANT ▒', lost: '✕ SIGNAL PERDU ✕',
        correct: (points: number) => `✓ BONNE RÉPONSE · +${points} pour l’équipage`, notQuite: '✕ Presque.', answerWas: 'La réponse était :',
        saved: (n: number) => `enregistré pour l’équipage · réussi ${n}×`,
        crewScore: 'score de l’équipage →', anotherYear: 'essayer une autre année →',
    },
    profile: {
        crew: 'L’ÉQUIPAGE', everyone: 'chaque curl, chaque visite', pts: 'pts',
        toNext: (points: string, rank: string) => `${points} pts avant ${rank}`, highest: 'rang le plus haut atteint',
        traveller: 'VOYAGEUR', total: 'SCORE TOTAL', stats: 'STATS', fields: 'DOMAINES DE DÉCOUVERTE', earn: 'GAGNER DES POINTS',
        discovered: 'DÉCOUVERTES', inJournal: 'AU JOURNAL', challenges: 'DÉFIS', fieldsDone: 'DOMAINES',
        newStory: 'une nouvelle histoire entre au journal', journalPart: (discovery: number, journal: number) => `(${discovery} + ${journal} journal)`,
        solvedYear: 'une année de capsule dont l’équipage a réussi le défi', wholeField: 'un domaine de découverte complet',
        allStories: (n: number) => `les ${n} histoires collectées`,
        unreachable: 'Le registre de l’équipage est injoignable pour le moment. Réessayez bientôt.', profile: 'PROFIL',
        collect: 'collecter →', solve: 'répondre  →',
    },
    errors: {
        noExhibit: (token: string) => `Aucune pièce nommée ${token}. Utilisez un id ou une année :`,
        unsaved: (what: string) => `Le journal est injoignable, donc ${what}. Réessayez.`,
        nothingSaved: 'rien n’a été enregistré', answerNotSaved: 'votre réponse n’a pas été enregistrée',
        notAChoice: (answer: string) => `${answer} ne fait pas partie des choix.`, sendAnswer: 'Envoyez une réponse.', pickNumber: 'Choisissez un numéro :',
        onlyPost: 'Seuls /journal, /capsule et /spin acceptent -d. Essayez :',
    },
    spin: {
        answer: 'vos cinq réponses, dans l’ordre →', yourAnswer: 'votre réponse :', example: 'un numéro par question, de 1 à 4',
        badAnswers: (got: string) => `${got} ne fait pas cinq réponses. Envoyez un numéro de 1 à 4 par question, dans l’ordre :`,
        noAnswers: 'Envoyez vos cinq réponses, un numéro de 1 à 4 par question, dans l’ordre :',
        outOfRange: (year: string) => `La roue ne contient que 2006 à 2046, pas ${year}.`,
        scoring: 'correction de vos réponses', reading: 'lecture de l’archive', notSaved: 'joué pour le plaisir sur curl : rien n’est enregistré',
        seeIt: 'à voir au musée →', spinFirst: 'Faites d’abord tourner la roue, puis répondez avec l’année tirée :',
    },
};

export const TEXT: Record<Lang, TerminalText> = { fr: FR, en: EN };
