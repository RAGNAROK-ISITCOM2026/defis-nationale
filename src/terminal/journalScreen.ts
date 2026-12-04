import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import {
    CYAN_GRADIENT, GOLD_GRADIENT, PANEL_INNER, bold, box, center, gradientMeter, highlightRow, numbered,
    padEnd, sideBySide, tone, truncate, wrap,
} from './ansi.ts';
import { logLine, reveal, type Frame } from './effects.ts';
import { curlHint, hintLines, navBar, statusBar, totalCollections, type ScreenContext } from './screens.ts';
import { TEXT, localizeEvent, type Lang } from './text.ts';

export interface JournalView {
    /** Null when the journal store is unreachable. */
    counts: CrewCounts | null;
    /** Set right after a POST, to stamp the story that was just collected. */
    collected?: { event: TimelineEvent; count: number; at: Date };
}

interface Ranked { event: TimelineEvent; count: number }

const STAMP_WIDTH = 46;
const BAR_WIDTH = 18;

function stamp({ event, count, at }: NonNullable<JournalView['collected']>, lang: Lang): string[] {
    const t = TEXT[lang].journal;
    const when = at.toISOString().slice(0, 16).replace('T', ' · ');
    const line = (text: string, paint: (t: string) => string) => {
        const inner = center(text, STAMP_WIDTH);
        return center(`${tone.red('┃')}${paint(padEnd(inner, STAMP_WIDTH))}${tone.red('┃')}`);
    };
    return [
        center(tone.red(`┏${'━'.repeat(STAMP_WIDTH)}┓`)),
        line(t.archived(when), text => bold(tone.red(text))),
        line(truncate(localizeEvent(event, lang).title, STAMP_WIDTH - 2), text => text),
        line(t.stampLine(event.id, count), tone.dim),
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
function wingLine(kind: TimelineEvent['kind'], ranked: Ranked[], lang: Lang): string {
    const total = TIMELINE_EVENTS.filter(e => e.kind === kind).length;
    const found = ranked.filter(row => row.event.kind === kind).length;
    const isDocumented = kind === 'documented';
    const bar = gradientMeter(Math.round((found / total) * 12), 12, isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT);
    const t = TEXT[lang].journal;
    const label = isDocumented ? `${tone.gold('●')} ${t.documented}` : `${tone.cyan('◌')} ${t.imagined}`;
    return `${label} ${bar} ${bold(`${found}`)}${tone.dim(`/${total}`)}`;
}

function summaryPanels(counts: CrewCounts, ranked: Ranked[], lang: Lang): string[] {
    const t = TEXT[lang].journal;
    const top = ranked[0];
    const progress = [
        `${gradientMeter(Math.round((ranked.length / TIMELINE_EVENTS.length) * 14), 14, GOLD_GRADIENT)} ${bold(`${ranked.length} / ${TIMELINE_EVENTS.length}`)} ${tone.dim(t.storiesFound)}`,
        tone.dim(t.collections(totalCollections(counts))),
        top ? `${tone.dim(t.topStory)}  ${tone.gold(top.event.id)} ${tone.faint(`· ${top.count}`)}` : tone.dim(t.noStory),
    ];
    return sideBySide(
        { lines: progress, options: { title: numbered(1, t.progress) } },
        { lines: [wingLine('documented', ranked, lang), wingLine('imagined', ranked, lang)], options: { title: numbered(2, t.byWing) } },
    );
}

function collectedHeader(lang: Lang): string {
    const t = TEXT[lang].journal.header;
    return tone.faint(`${padEnd(` ${t.year}`, 6)}${padEnd('ID', 20)}${padEnd(t.title, 24)}${padEnd(t.collected, BAR_WIDTH + 1)}N`);
}

function collectedRow({ event, count }: Ranked, most: number, lang: Lang, collected?: JournalView['collected']): string[] {
    const isDocumented = event.kind === 'documented';
    const bar = gradientMeter(Math.max(1, Math.round((count / most) * BAR_WIDTH)), BAR_WIDTH, isDocumented ? GOLD_GRADIENT : CYAN_GRADIENT);
    const isNew = event.id === collected?.event.id;
    const value = isNew ? bold(tone.green(`${count} +1`)) : tone.faint(String(count));
    const id = isDocumented ? tone.gold(event.id) : tone.cyan(event.id);
    const title = truncate(localizeEvent(event, lang).title, 23);
    const row = ` ${tone.dim(String(event.year))} ${padEnd(id, 19)} ${padEnd(title, 23)} ${bar} ${value}`;
    if (!isNew) return [row];
    return [highlightRow(padEnd(`►${row.slice(1)}`, PANEL_INNER)), `  ${tone.faint('└')} ${tone.dim(TEXT[lang].journal.justStamped(count))}`];
}

function collectedPanel(ranked: Ranked[], context: ScreenContext, collected?: JournalView['collected']): string[] {
    const t = TEXT[context.lang].journal;
    const title = numbered(3, t.collected);
    if (!ranked.length) {
        return box([tone.dim(t.empty), curlHint(context, '/journal', 'id=higgs')], { title });
    }
    const most = ranked[0].count;
    return box([collectedHeader(context.lang), ...ranked.flatMap(row => collectedRow(row, most, context.lang, collected))], { title });
}

function missingPanel(ranked: Ranked[], lang: Lang): string[] {
    const t = TEXT[lang].journal;
    const found = new Set(ranked.map(row => row.event.id));
    const missing = TIMELINE_EVENTS.filter(event => !found.has(event.id)).map(event => event.id);
    const lines = missing.length ? wrap(missing.join('  '), PANEL_INNER).map(tone.faint) : [tone.gold(t.allFound)];
    return box(lines, { title: numbered(4, t.missing(missing.length), tone.dim) });
}

function journalBody(counts: CrewCounts, context: ScreenContext, collected?: JournalView['collected']): string[] {
    const ranked = rank(counts);
    return [...summaryPanels(counts, ranked, context.lang), ...collectedPanel(ranked, context, collected), ...missingPanel(ranked, context.lang)];
}

function journalParts(context: ScreenContext, { counts, collected }: JournalView) {
    const t = TEXT[context.lang].journal;
    const body = counts
        ? journalBody(counts, context, collected)
        : box([`${tone.red('✕')} ${tone.dim(t.unreachable)}`], { title: numbered(1, TEXT[context.lang].place.journal, tone.red) });
    return {
        top: [statusBar(context, TEXT[context.lang].place.journal, counts), ''],
        body: [
            ...body,
            `  ${tone.green('●')} ${tone.dim(t.alsoMuseum)} ${tone.link(context.origin)}`,
            ...hintLines(tone.dim(t.collect), curlHint(context, '/journal', 'id=higgs')),
            ...navBar(context, 'journal'),
        ],
    };
}

export function journalScreen(context: ScreenContext, view: JournalView): string[] {
    const { top, body } = journalParts(context, view);
    return [...top, ...(view.collected ? stamp(view.collected, context.lang) : []), ...body];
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
        ...reveal([logLine(TEXT[context.lang].journal.verifying(event.id)), logLine(TEXT[context.lang].journal.inking), ''], 260),
        ...reveal(stamp(view.collected, context.lang), 110),
        ...reveal(body, 12),
    ];
}
