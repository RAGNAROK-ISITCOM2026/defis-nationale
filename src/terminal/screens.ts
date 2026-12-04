import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import {
    CYAN_GRADIENT, GOLD_GRADIENT, PANEL_INNER, SCREEN_WIDTH, band, bold, box, center, gradientMeter, highlightRow,
    numbered, padEnd, sideBySide, sparkGlyph, tone, truncate, visibleWidth, wrap,
} from './ansi.ts';
import { bigText } from './bigText.ts';
import { parisPortalHero } from './pixelArt.ts';

/** What every screen may know about the request. */
export interface ScreenContext {
    /** Host, for copy-pastable commands. */
    host: string;
    /** Scheme + host, for links back to the web museum. */
    origin: string;
    /** Request time, shown as the Paris clock in the status bar. */
    now: Date;
    /**
     * True for ?plain. Pixel art is made only of colours, so without them it
     * would print as a wall of ▀; screens leave it out instead.
     */
    isPlain: boolean;
}

export type Place = 'home' | 'timeline' | 'exhibit' | 'journal' | 'capsule';

const PARIS_CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const totalCollections = (counts: CrewCounts): number => Object.values(counts).reduce((sum, n) => sum + n, 0);

/**
 * First line of every screen: where the traveller is, the Paris clock, and the
 * archive counters. The ★ total only appears when the screen already read the
 * journal, so the home screen never waits on the store.
 */
export function statusBar(context: ScreenContext, place: string, counts?: CrewCounts | null): string {
    const crumb = `${bold(tone.gold('◆ CHRONICLE ARCHIVE'))} ${place ? `${tone.faint('›')} ${bold(place)}` : tone.dim('─ living museum')}`;
    const stars = counts ? `  ${tone.gold(`${totalCollections(counts)} ★`)}` : '';
    const right = `${tone.dim(`◷ ${PARIS_CLOCK.format(context.now)} Paris`)}  ${tone.dim(`${TIMELINE_EVENTS.length} ◆`)}${stars}`;
    return ` ${padEnd(crumb, SCREEN_WIDTH - 2 - visibleWidth(right))}${right}`;
}

const NAV_ITEMS: readonly (readonly [Place, string, string])[] = [
    ['home', '⌂', '/'], ['timeline', '≡', '/timeline'], ['exhibit', '◆', '/exhibit/higgs'],
    ['journal', '✎', '/journal'], ['capsule', '✦', '/capsule/2046'],
];

/**
 * Last lines of every screen: every route, with the current one lit. Concrete
 * paths rather than <placeholders>, so they can be pasted and the root never
 * contains anything that looks like an HTML tag.
 */
export function navBar(current?: Place): string[] {
    const items = NAV_ITEMS.map(([place, icon, path]) =>
        place === current ? bold(tone.gold(`${icon} ${path}`)) : `${tone.faint(icon)} ${tone.dim(path)}`);
    return [tone.faint('─'.repeat(SCREEN_WIDTH)), ` ${items.join('   ')}   ${tone.faint('?plain')}`, ''];
}

interface Command { usage: string; purpose: string }

export function commandList({ host }: ScreenContext): Command[] {
    return [
        { usage: `curl ${host}/timeline`, purpose: 'the whole timeline' },
        { usage: `curl ${host}/exhibit/higgs`, purpose: 'one exhibit, up close' },
        { usage: `curl ${host}/journal`, purpose: 'the crew\'s shared journal' },
        { usage: `curl -d "id=higgs" ${host}/journal`, purpose: 'collect a story' },
        { usage: `curl ${host}/capsule/2046`, purpose: `engage the time drive ${tone.gold('✦')}` },
    ];
}

/** A two-column table when it fits `width`; otherwise each purpose drops under its command. */
function renderCommands(commands: Command[], width: number): string[] {
    const usageWidth = Math.max(...commands.map(c => c.usage.length)) + 4;
    const fits = usageWidth + Math.max(...commands.map(c => visibleWidth(c.purpose))) <= width;
    const shown = (usage: string) => `${tone.faint('$')} ${usage.replace(/^curl( -d "[^"]*")?/, m => tone.amber(m))}`;
    if (!fits) return commands.flatMap(({ usage, purpose }) => [shown(usage), `    ${tone.dim(purpose)}`]);
    return [
        tone.faint(padEnd('  CMD', usageWidth) + 'WHAT'),
        ...commands.map(({ usage, purpose }) => `${padEnd(shown(usage), usageWidth)}${tone.dim(purpose)}`),
    ];
}

const commandsPanel = (context: ScreenContext, index: number) =>
    box(renderCommands(commandList(context), PANEL_INNER), { title: numbered(index, 'COMMANDS') });

function archivePanelLines(): string[] {
    const documented = TIMELINE_EVENTS.filter(e => e.kind === 'documented').length;
    const imagined = TIMELINE_EVENTS.length - documented;
    const cells = (n: number) => Math.round((n / TIMELINE_EVENTS.length) * 14);
    return [
        `${tone.gold('●')} documented ${gradientMeter(cells(documented), 14, GOLD_GRADIENT)} ${tone.gold(String(documented))}`,
        `${tone.cyan('◌')} imagined   ${gradientMeter(cells(imagined), 14, CYAN_GRADIENT)} ${tone.cyan(String(imagined).padStart(2))}`,
        `${bold(tone.gold('▲'))} ${tone.dim('you are here · Paris 2026')}`,
        `${tone.faint('⌁')} ${tone.dim('2 rooms · 40 years · 2006 ↔ 2046')}`,
        `${tone.green('✎')} ${tone.dim('one journal: curl + 3D museum')}`,
        `${tone.gold('✦')} ${tone.dim('time drive: any year 2006–2046')}`,
    ];
}

// Home title bands: gold (214) on black, then violet (54) under the hero.
const TITLE_BAND = { background: 214, foreground: 16 };
const HERO_CAPTION = { background: 54, foreground: 230 };

/** The home screen's status bar: a solid gold band with the name and the Paris clock. */
function homeTitleBand(context: ScreenContext): string {
    const left = ' ◆ CHRONICLE ARCHIVE  ·  INSTITUTE FOR LIVING HISTORY';
    const right = `◷ ${PARIS_CLOCK.format(context.now)} Paris  ${TIMELINE_EVENTS.length} ◆ `;
    return band(`${padEnd(left, SCREEN_WIDTH - visibleWidth(right))}${right}`, TITLE_BAND.background, TITLE_BAND.foreground);
}

export function homeScreen(context: ScreenContext): string[] {
    const pitch = 'A living museum of human achievement, twenty years back and twenty forward. '
        + 'Collect the stories that helped humanity grow into the crew\'s shared journal.';
    const caption = '   ▲ PARIS 2026 · the portal is open · twenty years back, twenty forward';
    return [
        homeTitleBand(context),
        ...(context.isPlain ? [] : parisPortalHero()),
        band(caption, HERO_CAPTION.background, HERO_CAPTION.foreground),
        '',
        ...bigText('CHRONICLE  ARCHIVE', GOLD_GRADIENT).map(line => center(line)),
        '',
        ...sideBySide(
            { lines: [`${bold('History is')} ${bold(tone.gold('still happening.'))}`, ...wrap(pitch, 36)], options: { title: numbered(1, 'MISSION') } },
            { lines: archivePanelLines(), options: { title: numbered(2, 'ARCHIVE') } },
        ),
        ...commandsPanel(context, 3),
        ...navBar('home'),
    ];
}

// Timeline axis, drawn inside a full-width panel.
const axisColumn = (year: number) => Math.round(((year - 2006) / 40) * (PANEL_INNER - 1));
const marker = (event: TimelineEvent) => (event.kind === 'documented' ? tone.gold('●') : tone.cyan('◌'));
const YOU_ARE_HERE = bold(tone.gold('▲'));
/** Table label: the first word of a category ("MEDICINE & BIOTECH" → "MEDICINE"), so it fits its column. */
const shortCategory = (category: string) => truncate(category.split(' & ')[0], 13);

/** Braille columns over each exhibit's year, as tall as its share of the journal. */
function journalSpark(counts: CrewCounts): string {
    const most = Math.max(0, ...Object.values(counts));
    const row = Array<string>(PANEL_INNER).fill(' ');
    for (const event of TIMELINE_EVENTS) {
        const paintSpark = event.kind === 'documented' ? tone.gold : tone.cyan;
        row[axisColumn(event.year)] = paintSpark(sparkGlyph(counts[event.id] ?? 0, most));
    }
    return row.join('');
}

function timelineAxis(counts: CrewCounts | null): string[] {
    const labels = Array<string>(PANEL_INNER).fill(' ');
    for (const year of [2006, 2016, 2026, 2036, 2046]) {
        const start = Math.min(PANEL_INNER - 4, Math.max(0, axisColumn(year) - 2));
        [...String(year)].forEach((ch, i) => { labels[start + i] = ch; });
    }
    const axis = Array<string>(PANEL_INNER).fill(tone.faint('─'));
    for (const event of TIMELINE_EVENTS) axis[axisColumn(event.year)] = marker(event);
    axis[axisColumn(2026)] = YOU_ARE_HERE;
    const legend = `${tone.gold('●')} ${tone.dim('documented')}   ${tone.cyan('◌')} ${tone.dim('imagined')}   ${tone.gold('▲')} ${tone.dim('Paris 2026')}   ${tone.gold('⣿')} ${tone.dim('journal')}`;
    return [...(counts ? [journalSpark(counts)] : []), axis.join(''), tone.dim(labels.join('')), center(legend, PANEL_INNER)];
}

const TABLE_HEADER = tone.faint(`${padEnd(' YEAR', 8)}${padEnd('CATEGORY', 14)}${padEnd('TITLE', 31)}${padEnd('ID', 19)}   ★`);

function starCell(counts: CrewCounts | null, id: string): string {
    if (!counts) return tone.faint('  -');
    const count = counts[id] ?? 0;
    return count > 0 ? tone.gold(`${String(count).padStart(3)}★`) : tone.faint('  ·');
}

function timelineRow(event: TimelineEvent, counts: CrewCounts | null): string {
    const title = truncate(event.title, 30);
    return ` ${tone.amber(String(event.year))} ${marker(event)} ${padEnd(tone.dim(shortCategory(event.category)), 14)}`
        + `${padEnd(event.kind === 'documented' ? title : tone.cyan(title), 31)}${padEnd(tone.faint(event.id), 19)}${starCell(counts, event.id)}`;
}

/** The present between the two rooms: no exhibit stands for it, so it gets its own highlighted row. */
const youAreHereRow = () => highlightRow(padEnd('►2026 ▲ YOU ARE HERE · Paris 2026, the night of the Nuit de l\'Info', PANEL_INNER));

/** Room title with the room's own year span, e.g. "THE RECENT PAST · 2006 — 2024". */
function roomTitle(index: number, name: string, events: TimelineEvent[], color?: (text: string) => string): string {
    const years = events.map(event => event.year);
    return numbered(index, `${name} · ${Math.min(...years)} — ${Math.max(...years)}`, color);
}

export function timelineScreen(context: ScreenContext, counts: CrewCounts | null): string[] {
    // Rooms follow the museum's two wings: documented history, then imagined futures.
    const past = TIMELINE_EVENTS.filter(e => e.kind === 'documented');
    const future = TIMELINE_EVENTS.filter(e => e.kind === 'imagined');
    const rows = (events: TimelineEvent[]) => [TABLE_HEADER, ...events.map(event => timelineRow(event, counts))];
    return [
        statusBar(context, 'TIMELINE', counts),
        '',
        ...box(timelineAxis(counts), { title: numbered(1, `2006 ↔ 2046 · ${TIMELINE_EVENTS.length} EXHIBITS`) }),
        ...box([...rows(past), youAreHereRow()], { color: tone.amber, title: roomTitle(2, 'THE RECENT PAST', past) }),
        ...box(rows(future), { color: tone.teal, title: roomTitle(3, 'FUTURES WING', future, tone.cyan) }),
        `  ${tone.dim('read one →')} curl ${tone.amber(`${context.host}/exhibit/`)}${tone.faint('<id or year>')}`,
        ...navBar('timeline'),
    ];
}

export function notFoundScreen(context: ScreenContext, path: string): string[] {
    return [
        statusBar(context, 'NOT FOUND'),
        '',
        `  ${tone.red('✕')} ${bold('Nothing is archived at')} ${tone.amber(path.slice(0, 50))}`,
        `  ${tone.dim('The archive answers these commands:')}`,
        '',
        ...commandsPanel(context, 1),
        ...navBar(),
    ];
}
