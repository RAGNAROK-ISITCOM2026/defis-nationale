import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import { bold, center, meter, padEnd, rule, tone } from './ansi.ts';
import type { ScreenContext } from './screens.ts';

export interface JournalView {
    /** Null when the journal store is unreachable. */
    counts: CrewCounts | null;
    /** Set right after a POST, to stamp the story that was just collected. */
    collected?: { event: TimelineEvent; count: number; at: Date };
}

const STAMP_WIDTH = 46;

function stamp({ event, count, at }: NonNullable<JournalView['collected']>): string[] {
    const when = at.toISOString().slice(0, 16).replace('T', ' · ');
    const line = (text: string, paint: (t: string) => string) => {
        const inner = center(text, STAMP_WIDTH);
        return center(`${tone.red('┃')}${paint(padEnd(inner, STAMP_WIDTH))}${tone.red('┃')}`);
    };
    return [
        center(tone.red(`┏${'━'.repeat(STAMP_WIDTH)}┓`)),
        line(`★  ARCHIVED · ${when} UTC  ★`, text => bold(tone.red(text))),
        line(event.title, text => text),
        line(`exhibit ${event.id} · collection #${count}`, tone.dim),
        center(tone.red(`┗${'━'.repeat(STAMP_WIDTH)}┛`)),
        '',
    ];
}

function rankedBars(counts: CrewCounts, highlight?: string): string[] {
    const ranked = TIMELINE_EVENTS
        .map(event => ({ event, count: counts[event.id] ?? 0 }))
        .filter(row => row.count > 0)
        .sort((a, b) => b.count - a.count);
    const most = ranked[0]?.count ?? 1;
    return ranked.map(({ event, count }) => {
        const paint = event.kind === 'documented' ? tone.gold : tone.cyan;
        const bar = paint('█'.repeat(Math.max(1, Math.round((count / most) * 40))));
        const value = event.id === highlight ? bold(tone.green(`${count} +1`)) : tone.faint(String(count));
        return `  ${tone.dim(String(event.year))} ${padEnd(event.id, 19)}${bar} ${value}`;
    });
}

function journalBody(counts: CrewCounts, { host }: ScreenContext, highlight?: string): string[] {
    const found = TIMELINE_EVENTS.filter(event => (counts[event.id] ?? 0) > 0).length;
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    const bars = rankedBars(counts, highlight);
    return [
        `  ${meter(found * 4, TIMELINE_EVENTS.length * 4, tone.gold)}  ${bold(`${found} / ${TIMELINE_EVENTS.length}`)} ${tone.dim('stories found')}`,
        `  ${tone.dim(`${total} collections so far, by curl and by the 3D museum alike`)}`,
        '',
        ...(bars.length ? bars : [`  ${tone.dim('The journal is still empty. Be the first:')}`, `  curl ${tone.amber(`-d "id=higgs" ${host}/journal`)}`]),
    ];
}

export function journalScreen(context: ScreenContext, { counts, collected }: JournalView): string[] {
    const body = counts
        ? journalBody(counts, context, collected?.event.id)
        : [`  ${tone.red('✕')} ${tone.dim('The crew journal is unreachable right now. Try again in a moment.')}`];
    return [
        '',
        ...(collected ? stamp(collected) : []),
        rule('THE CREW\'S FIELD JOURNAL'),
        '',
        ...body,
        '',
        `  ${tone.green('●')} ${tone.dim('the same journal lives in the museum →')} ${tone.link(`https://${context.host}`)}`,
        `  ${tone.dim('add a story →')} curl ${tone.amber(`-d "id=<id or year>" ${context.host}/journal`)}`,
        '',
    ];
}
