import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents.ts';
import { ERAS, RARITY, eraOf, rarityOf, type EraId } from '../game/achievements/eras.ts';
import { isMilestone } from '../game/achievements/milestones.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import {
    GOLD_GRADIENT, PANEL_INNER, SCREEN_WIDTH, band, bold, box, center, gradientMeter, highlightRow,
    numbered, padEnd, paint, sparkGlyph, tone, truncate, visibleWidth, type Paint,
} from './ansi.ts';
import { bigText } from './bigText.ts';
import { reveal, type Frame } from './effects.ts';
import { parisPortalHero } from './pixelArt.ts';
import { TEXT, WEB, localizeEvent, type Lang } from './text.ts';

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
    /** French by default; English with ?lang=en. */
    lang: Lang;
}

/**
 * A full link to `path` that keeps the reader's language: in English every
 * printed command carries ?lang=en, so following it stays in English.
 */
export function link({ origin, lang }: ScreenContext, path: string): string {
    if (lang === 'fr') return `${origin}${path}`;
    return `${origin}${path}${path.includes('?') ? '&' : '?'}lang=en`;
}

/**
 * A curl command for `path`. A URL holding "&" is quoted, because an unquoted
 * & ends the command in every shell; `form` is the -d body.
 */
export function curlCommand(context: ScreenContext, path: string, form?: string): string {
    const url = link(context, path);
    return `curl ${form ? `-d "${form}" ` : ''}${url.includes('&') ? `"${url}"` : url}`;
}

/** The same command as printed in hints: `curl` plain, its arguments in amber. */
export function curlHint(context: ScreenContext, path: string, form?: string): string {
    return `curl ${tone.amber(curlCommand(context, path, form).slice('curl '.length))}`;
}

export type Place = 'home' | 'timeline' | 'exhibit' | 'journal' | 'capsule' | 'spin' | 'profile';

const PARIS_CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const totalCollections = (counts: CrewCounts): number => Object.values(counts).reduce((sum, n) => sum + n, 0);

/**
 * First line of every screen: where the traveller is, the Paris clock, and the
 * archive counters. The ★ total only appears when the screen already read the
 * journal, so the home screen never waits on the store.
 */
export function statusBar(context: ScreenContext, place: string, counts?: CrewCounts | null): string {
    const crumb = `${bold(tone.gold('◆ CHRONICLE ARCHIVE'))} ${place ? `${tone.faint('›')} ${bold(place)}` : tone.dim(`─ ${TEXT[context.lang].livingMuseum}`)}`;
    const stars = counts ? `  ${tone.gold(`${totalCollections(counts)} ★`)}` : '';
    const right = `${tone.dim(`◷ ${PARIS_CLOCK.format(context.now)} Paris`)}  ${tone.dim(`${TIMELINE_EVENTS.length} ◆`)}${stars}`;
    return ` ${padEnd(crumb, SCREEN_WIDTH - 2 - visibleWidth(right))}${right}`;
}

const NAV_ITEMS: readonly (readonly [Place, string, string])[] = [
    ['home', '⌂', '/'], ['timeline', '≡', '/timeline'], ['exhibit', '◆', '/exhibit/higgs'],
    ['journal', '✎', '/journal'], ['capsule', '✦', '/capsule'], ['spin', '⟲', '/spin'], ['profile', '◉', '/profile'],
];

/**
 * Last lines of every screen: every route, with the current one lit. Concrete
 * paths rather than <placeholders>, so they can be pasted and the root never
 * contains anything that looks like an HTML tag. Seven routes fill the 80
 * columns exactly with two-space gaps, so the capsule is listed as /capsule
 * (2046 by default) and ?plain only on the home screen.
 */
export function navBar({ lang }: ScreenContext, current?: Place): string[] {
    const items = NAV_ITEMS.map(([place, icon, path]) =>
        place === current ? bold(tone.gold(`${icon} ${path}`)) : `${tone.faint(icon)} ${tone.dim(path)}`);
    // The paths alone would open the French screens, so the English bar says how to stay in English.
    const label = lang === 'en' ? '── add ?lang=en ' : '';
    return [tone.faint(label + '─'.repeat(SCREEN_WIDTH - label.length)), ` ${items.join('  ')}`, ''];
}

/**
 * A labelled, pasteable command, e.g. "  collect → curl -d … https://host/journal".
 * Full https:// links are long, so the command drops under its label when the
 * pair would pass 80 columns.
 */
export function hintLines(label: string, command: string): string[] {
    const line = `  ${label} ${command}`;
    if (visibleWidth(line) <= SCREEN_WIDTH) return [line];
    if (visibleWidth(`  ${command}`) <= SCREEN_WIDTH) return [`  ${label}`, `  ${command}`];
    if (visibleWidth(command) <= SCREEN_WIDTH) return [`  ${label}`, command];
    // A long host, a long id and ?lang=en can pass 80 columns even alone (never on
    // ragnarok.buildcom.tn, whose worst case is 77): break before the URL with a
    // shell line continuation, so it still pastes as one command.
    const at = command.indexOf('https://');
    return [`  ${label}`, `${command.slice(0, at).trimEnd()} \\`, `  ${command.slice(at)}`];
}

interface Command { usage: string; purpose: string }

/**
 * Full https:// links, the same URLs a browser opens on the website, so each
 * one can be clicked or pasted. The last one switches language.
 */
export function commandList(context: ScreenContext): Command[] {
    const t = TEXT[context.lang].commands;
    const other = context.lang === 'fr' ? `${context.origin}/?lang=en` : `${context.origin}/`;
    return [
        { usage: curlCommand(context, '/timeline'), purpose: t.timeline },
        { usage: curlCommand(context, '/exhibit/higgs'), purpose: t.exhibit },
        { usage: curlCommand(context, '/journal'), purpose: t.journal },
        { usage: curlCommand(context, '/journal', 'id=higgs'), purpose: t.collect },
        { usage: curlCommand(context, '/capsule/2046'), purpose: `${t.capsule} ${tone.gold('✦')}` },
        { usage: curlCommand(context, '/spin'), purpose: `${t.spin} ${tone.gold('⟲')}` },
        { usage: curlCommand(context, '/profile'), purpose: t.profile },
        { usage: curlCommand(context, '/?plain'), purpose: t.plain },
        { usage: `curl ${other}`, purpose: TEXT[context.lang].langSwitch.label },
    ];
}

/** A two-column table when it fits `width`; otherwise each purpose drops under its command. */
function renderCommands(commands: Command[], width: number, lang: Lang): string[] {
    const usageWidth = Math.max(...commands.map(c => c.usage.length)) + 4;
    const fits = usageWidth + Math.max(...commands.map(c => visibleWidth(c.purpose))) <= width;
    const shown = (usage: string) => `${tone.faint('$')} ${usage.replace(/^curl( -d "[^"]*")?/, m => tone.amber(m))}`;
    const t = TEXT[lang].commands;
    if (!fits) return commands.flatMap(({ usage, purpose }) => [shown(usage), `    ${tone.dim(purpose)}`]);
    return [
        tone.faint(padEnd(`  ${t.cmd}`, usageWidth) + t.what),
        ...commands.map(({ usage, purpose }) => `${padEnd(shown(usage), usageWidth)}${tone.dim(purpose)}`),
    ];
}

const commandsPanel = (context: ScreenContext, index: number) =>
    box(renderCommands(commandList(context), PANEL_INNER, context.lang), { title: numbered(index, TEXT[context.lang].commands.title) });

// Home title bands: gold (214) on black, then violet (54) under the hero.
const TITLE_BAND = { background: 214, foreground: 16 };
const HERO_CAPTION = { background: 54, foreground: 230 };

/** The home screen's status bar: a solid gold band with the name and the Paris clock. */
function homeTitleBand(context: ScreenContext): string {
    const left = ` ◆ CHRONICLE ARCHIVE  ·  ${WEB[context.lang].topbar.tagline}`;
    const right = `◷ ${PARIS_CLOCK.format(context.now)} Paris  ${TIMELINE_EVENTS.length} ◆ `;
    return band(`${padEnd(left, SCREEN_WIDTH - visibleWidth(right))}${right}`, TITLE_BAND.background, TITLE_BAND.foreground);
}

export function homeScreen(context: ScreenContext): string[] {
    const t = TEXT[context.lang].home;
    const caption = `   ▲ ${t.caption}`;
    return [
        homeTitleBand(context),
        ...(context.isPlain ? [] : parisPortalHero()),
        band(caption, HERO_CAPTION.background, HERO_CAPTION.foreground),
        '',
        ...bigText('CHRONICLE  ARCHIVE', GOLD_GRADIENT).map(line => center(line)),
        '',
        // The brief asks for the app's purpose in three lines: exactly three, full width.
        ...box([
            `${bold(t.mission[0])} ${bold(tone.gold(t.mission[1]))}`,
            t.mission[2],
            t.mission[3],
        ], { title: numbered(1, 'MISSION') }),
        // Commands follow the purpose directly, so no other panel reads as part of it.
        ...commandsPanel(context, 2),
        ...navBar(context, 'home'),
    ];
}

// Timeline axis, drawn inside a full-width panel.
const axisColumn = (year: number) => Math.round(((year - 2006) / 40) * (PANEL_INNER - 1));
export const marker = (event: TimelineEvent) => (event.kind === 'documented' ? tone.gold('●') : tone.cyan('◌'));

const RARITY_COLOR = { common: 245, rare: 75, epic: 176, legendary: 214 } as const;

/** Rarity as four pips, like the web's diamonds; empty ones use ◇ so ?plain keeps the level. */
export function rarityPips(event: TimelineEvent): string {
    const rarity = rarityOf(event);
    const { pips } = RARITY[rarity];
    return paint(RARITY_COLOR[rarity])('◆'.repeat(pips)) + tone.faint('◇'.repeat(4 - pips));
}

/** "LEGENDARY · changed how humanity lives", in the rarity's colour. */
export function rarityLabel(event: TimelineEvent, lang: Lang): string {
    const rarity = rarityOf(event);
    const { label, note } = WEB[lang].rarity[rarity];
    return `${paint(RARITY_COLOR[rarity])(label.toUpperCase())} ${tone.faint('·')} ${tone.dim(note.charAt(0).toLowerCase() + note.slice(1))}`;
}

/** Eras that hold at least one exhibit, oldest first. */
const erasOnShow = () => ERAS.filter(era => TIMELINE_EVENTS.some(event => eraOf(event).id === era.id));
const YOU_ARE_HERE = bold(tone.gold('▲'));
/** Table label: a short name for the category ("MEDICINE & BIOTECH" → "MEDICINE"), so it fits its column. */
const shortCategory = (event: TimelineEvent, lang: Lang) => truncate(TEXT[lang].timeline.short[event.category], 10);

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

function timelineAxis(counts: CrewCounts | null, lang: Lang): string[] {
    const labels = Array<string>(PANEL_INNER).fill(' ');
    for (const year of [2006, 2016, 2026, 2036, 2046]) {
        const start = Math.min(PANEL_INNER - 4, Math.max(0, axisColumn(year) - 2));
        [...String(year)].forEach((ch, i) => { labels[start + i] = ch; });
    }
    const axis = Array<string>(PANEL_INNER).fill(tone.faint('─'));
    for (const event of TIMELINE_EVENTS) axis[axisColumn(event.year)] = marker(event);
    axis[axisColumn(2026)] = YOU_ARE_HERE;
    const t = TEXT[lang].timeline.legend;
    // Two spaces between entries, so the landmark key still fits the panel in French.
    const legend = [
        `${tone.gold('●')} ${tone.dim(t.documented)}`, `${tone.cyan('◌')} ${tone.dim(t.imagined)}`, `${tone.gold('▲')} ${tone.dim(t.here)}`,
        `${tone.gold('⣿')} ${tone.dim(t.journal)}`, `${tone.gold('◆')} ${tone.dim(t.rarity)}`, `${tone.gold('✶')} ${tone.dim(t.landmark)}`,
    ].join('  ');
    return [...(counts ? [journalSpark(counts)] : []), axis.join(''), tone.dim(labels.join('')), center(legend, PANEL_INNER), ...recoveredLines(counts, lang)];
}

/** "12 / 36 achievements recovered by the crew": the shared journal is the crew's discovery log. */
function recoveredLines(counts: CrewCounts | null, lang: Lang): string[] {
    if (!counts) return [];
    const recovered = TIMELINE_EVENTS.filter(event => (counts[event.id] ?? 0) > 0).length;
    const bar = gradientMeter(Math.round((recovered / TIMELINE_EVENTS.length) * 20), 20, GOLD_GRADIENT);
    return ['', center(`${bar} ${bold(`${recovered} / ${TIMELINE_EVENTS.length}`)} ${tone.dim(TEXT[lang].timeline.recovered)}`, PANEL_INNER)];
}

function tableHeader(lang: Lang): string {
    const t = TEXT[lang].timeline.header;
    return tone.faint(`${padEnd(` ${t.year}`, 8)}${padEnd(t.category, 11)}${padEnd(t.title, 29)}${padEnd(t.rare, 5)}${padEnd('ID', 19)}   ★`);
}

function starCell(counts: CrewCounts | null, id: string): string {
    if (!counts) return tone.faint('  -');
    const count = counts[id] ?? 0;
    return count > 0 ? tone.gold(`${String(count).padStart(3)}★`) : tone.faint('  ·');
}

function timelineRow(event: TimelineEvent, counts: CrewCounts | null, lang: Lang): string {
    // The year column holds four digits; a span like "2024–26" rides at the end of the title instead.
    const badge = isMilestone(event.id) ? `${tone.gold('✶')} ` : '';
    const span = event.yearLabel ? ` (${event.yearLabel})` : '';
    const title = truncate(localizeEvent(event, lang).title, 28 - (badge ? 2 : 0) - span.length) + span;
    return ` ${tone.amber(String(event.year))} ${marker(event)} ${padEnd(tone.dim(shortCategory(event, lang)), 11)}`
        + `${padEnd(badge + (event.kind === 'documented' ? title : tone.cyan(title)), 29)}${rarityPips(event)} `
        + `${padEnd(tone.faint(event.id), 19)}${starCell(counts, event.id)}`;
}

/** The present, closing the Connected Present room: no exhibit stands for it, so it gets its own highlighted row. */
const youAreHereRow = (lang: Lang) => highlightRow(padEnd(TEXT[lang].timeline.youAreHere, PANEL_INNER));

/** Room title with the room's own year span, e.g. "EARLY DIGITAL AGE · 2006 — 2020 · 12". */
function roomTitle(index: number, name: string, events: TimelineEvent[], color?: Paint): string {
    const years = events.map(event => event.year);
    return numbered(index, `${name.toUpperCase()} · ${Math.min(...years)} — ${Math.max(...years)} · ${events.length}`, color);
}

/** Era colours on the terminal: gold history, a cool blue present and the cyan future, like the museum. */
export const ERA_STYLE: Record<EraId, { frame: Paint; title: Paint }> = {
    ancient: { frame: tone.amber, title: tone.gold },
    digital: { frame: tone.amber, title: tone.gold },
    modern: { frame: paint(67), title: paint(110) },
    future: { frame: tone.teal, title: tone.cyan },
};

function eraRoom(index: number, eraId: EraId, counts: CrewCounts | null, lang: Lang): string[] {
    const events = TIMELINE_EVENTS.filter(event => eraOf(event).id === eraId);
    const rows = [tableHeader(lang), ...events.map(event => timelineRow(event, counts, lang)), ...(eraId === 'modern' ? [youAreHereRow(lang)] : [])];
    const { frame, title } = ERA_STYLE[eraId];
    return box(rows, { color: frame, title: roomTitle(index, WEB[lang].eras[eraId].name, events, title) });
}

/** How to open one exhibit; the "(an id or a year)" hint is dropped when a long origin leaves no room. */
function readOneLine(context: ScreenContext): string {
    const t = TEXT[context.lang].timeline;
    const line = `  ${tone.dim(t.readOne)} curl ${tone.amber(link(context, '/exhibit/2012'))}`;
    const hint = ` ${tone.faint(t.idOrYear)}`;
    return visibleWidth(line + hint) <= SCREEN_WIDTH ? line + hint : line;
}

function timelineParts(context: ScreenContext, counts: CrewCounts | null) {
    // One room per historical era, as on the web timeline.
    const t = TEXT[context.lang];
    const rooms = erasOnShow().flatMap((era, i) => eraRoom(i + 2, era.id, counts, context.lang));
    return {
        top: [statusBar(context, t.place.timeline, counts), ''],
        axis: box(timelineAxis(counts, context.lang), { title: numbered(1, t.timeline.title(TIMELINE_EVENTS.length)) }),
        rooms: [...rooms, readOneLine(context), ...navBar(context, 'timeline')],
    };
}

export function timelineScreen(context: ScreenContext, counts: CrewCounts | null): string[] {
    const { top, axis, rooms } = timelineParts(context, counts);
    return [...top, ...axis, ...rooms];
}

/** The timeline, streamed: the axis drawn slowly, then the rooms cascade in like a departures board. */
export function timelineFrames(context: ScreenContext, counts: CrewCounts | null): Frame[] {
    const { top, axis, rooms } = timelineParts(context, counts);
    return [...reveal(top, 0), ...reveal(axis, 70), ...reveal(rooms, 16)];
}

export function notFoundScreen(context: ScreenContext, path: string): string[] {
    return [
        statusBar(context, TEXT[context.lang].place.notFound),
        '',
        `  ${tone.red('✕')} ${bold(TEXT[context.lang].notFound.nothing)} ${tone.amber(path.slice(0, 50))}`,
        `  ${tone.dim(TEXT[context.lang].notFound.answers)}`,
        '',
        ...commandsPanel(context, 1),
        ...navBar(context),
    ];
}
