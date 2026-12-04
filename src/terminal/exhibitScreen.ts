import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import { eraOf } from '../game/achievements/eras.ts';
import { galleryOf } from '../game/data/exhibitLookup.ts';
import { CYAN_GRADIENT, GOLD_GRADIENT, SCREEN_WIDTH, bold, box, padEnd, rule, tone, visibleWidth, wrap } from './ansi.ts';
import { ART_WIDTH, artFor } from './exhibitArt.ts';
import { bigText } from './bigText.ts';
import { ERA_STYLE, hintLines, navBar, rarityLabel, rarityPips, statusBar, type ScreenContext } from './screens.ts';

/** Journal counts are null when the journal store is unreachable. */
export interface ExhibitView { event: TimelineEvent; counts: CrewCounts | null }

function header(event: TimelineEvent): string[] {
    const index = TIMELINE_EVENTS.indexOf(event);
    const isDocumented = event.kind === 'documented';
    const era = eraOf(event);
    const gallery = galleryOf(event);
    const paintArt = isDocumented ? tone.amber : tone.cyan;
    const side = [
        `${tone.dim('EXHIBIT')} ${tone.faint(`${String(index + 1).padStart(2, '0')} / ${TIMELINE_EVENTS.length}`)}   ${tone.dim('ERA')} ${ERA_STYLE[era.id].title(era.name.toUpperCase())}`,
        '',
        ...bigText(String(event.year), isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT),
        `${paintArt(event.category)}  ${tone.faint('·')}  ${isDocumented ? tone.green('✓ DOCUMENTED') : tone.cyan('◌ IMAGINED')}`,
        '',
        `${rarityPips(event)} ${rarityLabel(event)}`,
        `${tone.dim('GALLERY')} ${gallery.name} ${tone.faint(`· ${gallery.room}`)}`,
    ];
    const art = artFor(event.category);
    const rows = Math.max(art.length, side.length);
    return Array.from({ length: rows }, (_, i) => `${paintArt(padEnd(art[i] ?? '', ART_WIDTH))}   ${side[i] ?? ''}`);
}

function sourceLines(event: TimelineEvent): string[] {
    if (!event.source) return [`  ${tone.faint('SOURCE')}  ${tone.cyan('◌ imagined by the 2046 curators')}`];
    const [first, ...rest] = wrap(event.source, 68);
    return [`  ${tone.faint('SOURCE')}  ${tone.link(first)}`, ...rest.map(part => `          ${tone.link(part)}`)];
}

function journalLine(collectedBy: number | null): string {
    if (collectedBy === null) return `  ${tone.faint('JOURNAL')} ${tone.dim('the crew journal is unreachable right now')}`;
    const stars = Math.min(8, collectedBy);
    const who = collectedBy === 1 ? '1 traveller' : `${collectedBy} travellers`;
    // Empty slots use a different glyph, not just a dimmer colour, so ?plain keeps the meaning.
    return `  ${tone.faint('JOURNAL')} ${tone.gold('★'.repeat(stars))}${tone.faint('☆'.repeat(8 - stars))} ${tone.dim('collected by')} ${who}`;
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
function collectHint(event: TimelineEvent, origin: string): string[] {
    const command = (token: string) => tone.amber(`curl -d "id=${token}" ${origin}/journal`);
    const isYearUnique = TIMELINE_EVENTS.filter(other => other.year === event.year).length === 1;
    const fits = visibleWidth(`  ${command(event.id)}`) <= SCREEN_WIDTH;
    return hintLines(tone.faint('COLLECT'), command(fits || !isYearUnique ? event.id : String(event.year)));
}

function quote(description: string): string[] {
    const lines = wrap(`“${description}”`, 74);
    return lines.map(line => `  ${tone.dim(line)}`);
}

export function exhibitScreen(context: ScreenContext, { event, counts }: ExhibitView): string[] {
    const collectedBy = counts ? counts[event.id] ?? 0 : null;
    return [
        statusBar(context, `EXHIBIT · ${event.year}`, counts),
        '',
        ...box(header(event)),
        '',
        `  ${bold(event.title)}`,
        ...quote(event.description),
        '',
        ...wrap(event.detail, 74).map(line => `  ${line}`),
        '',
        ...sourceLines(event),
        journalLine(collectedBy),
        ...collectHint(event, context.origin),
        '',
        rule(),
        navigation(event),
        ...navBar('exhibit'),
    ];
}
