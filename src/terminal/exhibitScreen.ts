import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents.ts';
import { CYAN_GRADIENT, GOLD_GRADIENT, SCREEN_WIDTH, bold, box, padEnd, rule, tone, visibleWidth, wrap } from './ansi.ts';
import { ART_WIDTH, artFor } from './exhibitArt.ts';
import { bigText } from './bigText.ts';

/** Collection count is null when the journal store is unreachable. */
export interface ExhibitView { event: TimelineEvent; collectedBy: number | null }

function header(event: TimelineEvent): string[] {
    const index = TIMELINE_EVENTS.indexOf(event);
    const isDocumented = event.kind === 'documented';
    const room = event.year <= 2026 ? 'THE RECENT PAST' : 'FUTURES WING';
    const paintArt = isDocumented ? tone.amber : tone.cyan;
    const side = [
        `${tone.dim('EXHIBIT')} ${tone.faint(`${String(index + 1).padStart(2, '0')} / ${TIMELINE_EVENTS.length}`)}   ${tone.dim('ROOM')} ${tone.faint(room)}`,
        '',
        ...bigText(String(event.year), isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT),
        `${paintArt(event.category)}  ${tone.faint('·')}  ${isDocumented ? tone.green('✓ DOCUMENTED') : tone.cyan('◌ IMAGINED')}`,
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
    return `  ${tone.faint('JOURNAL')} ${tone.gold('★'.repeat(stars))}${tone.faint('★'.repeat(8 - stars))} ${tone.dim('collected by')} ${who}`;
}

/** Previous exhibit on the left, next one flush right. */
function navigation(event: TimelineEvent): string {
    const index = TIMELINE_EVENTS.indexOf(event);
    const previous = TIMELINE_EVENTS[index - 1];
    const next = TIMELINE_EVENTS[index + 1];
    const left = previous ? `${tone.faint('◀')} ${tone.dim(`${previous.year} ${previous.id}`)}` : '';
    const right = next ? `${tone.dim(`${next.id} ${next.year}`)} ${tone.faint('▶')}` : '';
    return `  ${padEnd(left, SCREEN_WIDTH - 2 - visibleWidth(right))}${right}`;
}

function quote(description: string): string[] {
    const lines = wrap(`“${description}”`, 74);
    return lines.map(line => `  ${tone.dim(line)}`);
}

export function exhibitScreen({ event, collectedBy }: ExhibitView): string[] {
    return [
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
        `  ${tone.faint('COLLECT')} ${tone.amber(`curl -d "id=${event.id}" …/journal`)}`,
        '',
        rule(),
        navigation(event),
        '',
    ];
}
