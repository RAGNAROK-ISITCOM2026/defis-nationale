import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import {
    CYAN_GRADIENT, GOLD_GRADIENT, PANEL_INNER, bold, box, center, gradientMeter, highlightRow, numbered,
    padEnd, sideBySide, tone, truncate, wrap,
} from './ansi.ts';
import { logLine, reveal, type Frame } from './effects.ts';
import { hintLines, navBar, statusBar, totalCollections, type ScreenContext } from './screens.ts';

export interface JournalView {
    /** Null when the journal store is unreachable. */
    counts: CrewCounts | null;
    /** Set right after a POST, to stamp the story that was just collected. */
    collected?: { event: TimelineEvent; count: number; at: Date };
}

interface Ranked { event: TimelineEvent; count: number }

const STAMP_WIDTH = 46;
const BAR_WIDTH = 18;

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

function rank(counts: CrewCounts): Ranked[] {
    return TIMELINE_EVENTS
        .map(event => ({ event, count: counts[event.id] ?? 0 }))
        .filter(row => row.count > 0)
        .sort((a, b) => b.count - a.count);
}

/** Found / total for one wing, as a 12-cell gradient bar. */
function wingLine(kind: TimelineEvent['kind'], ranked: Ranked[]): string {
    const total = TIMELINE_EVENTS.filter(e => e.kind === kind).length;
    const found = ranked.filter(row => row.event.kind === kind).length;
    const isDocumented = kind === 'documented';
    const bar = gradientMeter(Math.round((found / total) * 12), 12, isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT);
    const label = isDocumented ? `${tone.gold('●')} documented` : `${tone.cyan('◌')} imagined  `;
    return `${label} ${bar} ${bold(`${found}`)}${tone.dim(`/${total}`)}`;
}

function summaryPanels(counts: CrewCounts, ranked: Ranked[]): string[] {
    const top = ranked[0];
    const progress = [
        `${gradientMeter(Math.round((ranked.length / TIMELINE_EVENTS.length) * 14), 14, GOLD_GRADIENT)} ${bold(`${ranked.length} / ${TIMELINE_EVENTS.length}`)} ${tone.dim('stories found')}`,
        tone.dim(`${totalCollections(counts)} collections · curl + 3D museum`),
        top ? `${tone.dim('top story')}  ${tone.gold(top.event.id)} ${tone.faint(`· ${top.count}`)}` : tone.dim('no story collected yet'),
    ];
    return sideBySide(
        { lines: progress, options: { title: numbered(1, 'PROGRESS') } },
        { lines: [wingLine('documented', ranked), wingLine('imagined', ranked)], options: { title: numbered(2, 'BY WING') } },
    );
}

const COLLECTED_HEADER = tone.faint(`${padEnd(' YEAR', 6)}${padEnd('ID', 20)}${padEnd('TITLE', 24)}${padEnd('COLLECTED', BAR_WIDTH + 1)}N`);

function collectedRow({ event, count }: Ranked, most: number, collected?: JournalView['collected']): string[] {
    const isDocumented = event.kind === 'documented';
    const bar = gradientMeter(Math.max(1, Math.round((count / most) * BAR_WIDTH)), BAR_WIDTH, isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT);
    const isNew = event.id === collected?.event.id;
    const value = isNew ? bold(tone.green(`${count} +1`)) : tone.faint(String(count));
    const id = isDocumented ? tone.gold(event.id) : tone.cyan(event.id);
    const row = ` ${tone.dim(String(event.year))} ${padEnd(id, 19)} ${padEnd(truncate(event.title, 23), 23)} ${bar} ${value}`;
    if (!isNew) return [row];
    return [highlightRow(padEnd(`►${row.slice(1)}`, PANEL_INNER)), `  ${tone.faint('└')} ${tone.dim(`just stamped · collection #${count}`)}`];
}

function collectedPanel(ranked: Ranked[], { origin }: ScreenContext, collected?: JournalView['collected']): string[] {
    const title = numbered(3, 'COLLECTED');
    if (!ranked.length) {
        return box([tone.dim('The journal is still empty. Be the first:'), `curl ${tone.amber(`-d "id=higgs" ${origin}/journal`)}`], { title });
    }
    const most = ranked[0].count;
    return box([COLLECTED_HEADER, ...ranked.flatMap(row => collectedRow(row, most, collected))], { title });
}

function missingPanel(ranked: Ranked[]): string[] {
    const found = new Set(ranked.map(row => row.event.id));
    const missing = TIMELINE_EVENTS.filter(event => !found.has(event.id)).map(event => event.id);
    const lines = missing.length ? wrap(missing.join('  '), PANEL_INNER).map(tone.faint) : [tone.gold('Every story is in the journal ✦')];
    return box(lines, { title: numbered(4, `STILL IN THE ARCHIVE · ${missing.length}`, tone.dim) });
}

function journalBody(counts: CrewCounts, context: ScreenContext, collected?: JournalView['collected']): string[] {
    const ranked = rank(counts);
    return [...summaryPanels(counts, ranked), ...collectedPanel(ranked, context, collected), ...missingPanel(ranked)];
}

function journalParts(context: ScreenContext, { counts, collected }: JournalView) {
    const body = counts
        ? journalBody(counts, context, collected)
        : box([`${tone.red('✕')} ${tone.dim('The crew journal is unreachable right now. Try again in a moment.')}`], { title: numbered(1, 'JOURNAL', tone.red) });
    return {
        top: [statusBar(context, 'JOURNAL', counts), ''],
        body: [
            ...body,
            `  ${tone.green('●')} ${tone.dim('also in the 3D museum →')} ${tone.link(context.origin)}`,
            ...hintLines(tone.dim('collect →'), `curl ${tone.amber(`-d "id=higgs" ${context.origin}/journal`)}`),
            ...navBar('journal'),
        ],
    };
}

export function journalScreen(context: ScreenContext, view: JournalView): string[] {
    const { top, body } = journalParts(context, view);
    return [...top, ...(view.collected ? stamp(view.collected) : []), ...body];
}

/**
 * The screen after a collection, streamed: the record is verified, the stamp
 * comes down line by line, then the journal with the new row highlighted.
 * Only called once the store has saved it, so the stamp is never a promise.
 */
export function collectFrames(context: ScreenContext, view: JournalView & { collected: NonNullable<JournalView['collected']> }): Frame[] {
    const { top, body } = journalParts(context, view);
    const { event } = view.collected;
    return [
        ...reveal(top, 0),
        ...reveal([logLine(`verifying exhibit ${event.id}`), logLine('inking the archive stamp'), ''], 260),
        ...reveal(stamp(view.collected), 110),
        ...reveal(body, 12),
    ];
}
