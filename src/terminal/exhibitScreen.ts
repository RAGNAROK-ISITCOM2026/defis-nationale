import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import { eraOf } from '../game/achievements/eras.ts';
import { galleryIndex } from '../game/data/exhibitLookup.ts';
import { CYAN_GRADIENT, GOLD_GRADIENT, SCREEN_WIDTH, bold, box, padEnd, rule, tone, visibleWidth, wrap } from './ansi.ts';
import { ART_WIDTH, artFor } from './exhibitArt.ts';
import { bigText } from './bigText.ts';
import { logLine, reveal, type Frame } from './effects.ts';
import { ERA_STYLE, curlHint, hintLines, navBar, rarityLabel, rarityPips, statusBar, type ScreenContext } from './screens.ts';
import { TEXT, WEB, localizeEvent, type Lang } from './text.ts';

/** Journal counts are null when the journal store is unreachable. */
export interface ExhibitView { event: TimelineEvent; counts: CrewCounts | null }

function header(event: TimelineEvent, lang: Lang): string[] {
    const t = TEXT[lang].exhibit;
    const index = TIMELINE_EVENTS.indexOf(event);
    const isDocumented = event.kind === 'documented';
    const era = eraOf(event);
    const [gallery, room] = t.galleries[galleryIndex(event)];
    const paintArt = isDocumented ? tone.amber : tone.cyan;
    const side = [
        `${tone.dim(t.exhibit)} ${tone.faint(`${String(index + 1).padStart(2, '0')} / ${TIMELINE_EVENTS.length}`)}   ${tone.dim(t.era)} ${ERA_STYLE[era.id].title(WEB[lang].eras[era.id].name.toUpperCase())}`,
        '',
        ...bigText(String(event.year), isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT),
        `${paintArt(WEB[lang].categories[event.category])}  ${tone.faint('·')}  ${isDocumented ? tone.green(t.documented) : tone.cyan(t.imagined)}`,
        '',
        `${rarityPips(event)} ${rarityLabel(event, lang)}`,
        `${tone.dim(t.gallery)} ${gallery} ${tone.faint(`· ${room}`)}`,
    ];
    const art = artFor(event.category);
    const rows = Math.max(art.length, side.length);
    return Array.from({ length: rows }, (_, i) => `${paintArt(padEnd(art[i] ?? '', ART_WIDTH))}   ${side[i] ?? ''}`);
}

function sourceLines(event: TimelineEvent, lang: Lang): string[] {
    const t = TEXT[lang].exhibit;
    if (!event.source) return [`  ${tone.faint(t.source)}  ${tone.cyan(t.curators)}`];
    const [first, ...rest] = wrap(event.source, 68);
    const links = [`  ${tone.faint(t.source)}  ${tone.link(first)}`, ...rest.map(part => `          ${tone.link(part)}`)];
    // Imagined futures link to the real science behind them, not to a record of the event.
    if (event.kind === 'imagined') return [`  ${tone.faint(t.source)}  ${tone.cyan(t.curators)} ${tone.dim(t.learnMore)}`, ...links.map(l => l.replace(t.source, ' '.repeat(t.source.length)))];
    return links;
}

function journalLine(collectedBy: number | null, lang: Lang): string {
    const t = TEXT[lang].exhibit;
    if (collectedBy === null) return `  ${tone.faint(t.journal)} ${tone.dim(t.unreachable)}`;
    const stars = Math.min(8, collectedBy);
    // Empty slots use a different glyph, not just a dimmer colour, so ?plain keeps the meaning.
    return `  ${tone.faint(t.journal)} ${tone.gold('★'.repeat(stars))}${tone.faint('☆'.repeat(8 - stars))} ${tone.dim(t.collectedBy)} ${t.travellers(collectedBy)}`;
}

/** Previous exhibit on the left, next one flush right; the timeline at either end. */
function navigation(event: TimelineEvent): string {
    const index = TIMELINE_EVENTS.indexOf(event);
    const previous = TIMELINE_EVENTS[index - 1];
    const next = TIMELINE_EVENTS[index + 1];
    const left = `${tone.faint('◀')} ${tone.dim(previous ? `${previous.year} ${previous.id}` : '/timeline')}`;
    const right = `${tone.dim(next ? `${next.id} ${next.year}` : '/timeline')} ${tone.faint('▶')}`;
    return `  ${padEnd(left, SCREEN_WIDTH - 2 - visibleWidth(right))}${right}`;
}

/**
 * The collect command. With a long host and a long id even the wrapped command
 * passes 80 columns; collecting by year works too, so the year is used then,
 * when no other exhibit shares it.
 */
function collectHint(event: TimelineEvent, context: ScreenContext): string[] {
    const command = (token: string) => curlHint(context, '/journal', `id=${token}`);
    const isYearUnique = TIMELINE_EVENTS.filter(other => other.year === event.year).length === 1;
    const fits = visibleWidth(`  ${command(event.id)}`) <= SCREEN_WIDTH;
    return hintLines(tone.faint(TEXT[context.lang].exhibit.collect), command(fits || !isYearUnique ? event.id : String(event.year)));
}

function quote(description: string, lang: Lang): string[] {
    const lines = wrap(TEXT[lang].exhibit.quote(description), 74);
    return lines.map(line => `  ${tone.dim(line)}`);
}

interface ExhibitParts { top: string[]; header: string[]; body: string[] }

function exhibitParts(context: ScreenContext, { event, counts }: ExhibitView): ExhibitParts {
    const collectedBy = counts ? counts[event.id] ?? 0 : null;
    // Lookups use the original event; only the visible texts are translated.
    const text = localizeEvent(event, context.lang);
    return {
        top: [statusBar(context, `${TEXT[context.lang].place.exhibit} · ${event.year}`, counts), ''],
        header: box(header(event, context.lang)),
        body: [
            '',
            `  ${bold(text.title)}`,
            ...quote(text.description, context.lang),
            '',
            ...wrap(text.detail, 74).map(line => `  ${line}`),
            '',
            ...sourceLines(event, context.lang),
            journalLine(collectedBy, context.lang),
            ...collectHint(event, context),
            '',
            rule(),
            navigation(event),
            ...navBar(context, 'exhibit'),
        ],
    };
}

/** The retrieval log printed before the record opens, e.g. "decrypting record 2012/HIGGS". */
function retrieval(event: TimelineEvent, lang: Lang): string[] {
    const t = TEXT[lang].exhibit;
    const index = String(TIMELINE_EVENTS.indexOf(event) + 1).padStart(2, '0');
    return [
        logLine(t.locating(index, TIMELINE_EVENTS.length, t.galleries[galleryIndex(event)][0])),
        logLine(t.decrypting(`${event.year}/${event.id.toUpperCase()}`)),
        logLine(t.projecting, t.online),
        '',
    ];
}

export function exhibitScreen(context: ScreenContext, view: ExhibitView): string[] {
    const { top, header: card, body } = exhibitParts(context, view);
    return [...top, ...card, ...body];
}

/** The exhibit, streamed: the retrieval log, the hologram scanned in row by row, then the text. */
export function exhibitFrames(context: ScreenContext, view: ExhibitView): Frame[] {
    const { top, header: card, body } = exhibitParts(context, view);
    return [...reveal(top, 0), ...reveal(retrieval(view.event, context.lang), 220), ...reveal(card, 35), ...reveal(body, 12)];
}
