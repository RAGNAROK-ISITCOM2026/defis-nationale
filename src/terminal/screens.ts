import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents.ts';
import { GOLD_GRADIENT, SCREEN_WIDTH, bold, center, padEnd, rule, tone, visibleWidth } from './ansi.ts';
import { bigText } from './bigText.ts';

/** What every screen may know about the request: the host, for copy-pastable commands. */
export interface ScreenContext {
    host: string;
    /** Scheme + host, for links back to the web museum. */
    origin: string;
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

/** Two columns when they fit in 80; otherwise the purpose drops under its command. */
function renderCommands(commands: Command[]): string[] {
    const usageWidth = Math.max(...commands.map(c => c.usage.length)) + 2;
    const fits = 4 + usageWidth + Math.max(...commands.map(c => visibleWidth(c.purpose))) <= SCREEN_WIDTH;
    return commands.flatMap(({ usage, purpose }) => {
        const shown = `  ${tone.faint('$')} ${usage.replace(/^curl( -d "[^"]*")?/, m => tone.amber(m))}`;
        return fits ? [`${padEnd(shown, 4 + usageWidth)}${tone.dim(purpose)}`] : [shown, `      ${tone.dim(purpose)}`];
    });
}

export function homeScreen(context: ScreenContext): string[] {
    const documented = TIMELINE_EVENTS.filter(e => e.kind === 'documented').length;
    const imagined = TIMELINE_EVENTS.length - documented;
    const dot = tone.faint('·');
    return [
        '',
        ...bigText('CHRONICLE  ARCHIVE', GOLD_GRADIENT).map(line => center(line)),
        '',
        center(`${tone.dim('INSTITUTE FOR LIVING HISTORY')}  ${dot}  ${tone.green('●')} ${tone.dim('ARCHIVE LINK STABLE')}  ${dot}  ${tone.gold('2006 ↔ 2046')}`),
        '',
        rule('FIELD ACCESS / 01'),
        '',
        `  ${bold('History is')} ${bold(tone.gold('still happening.'))}`,
        `  A living museum of human achievement, twenty years back and twenty forward.`,
        `  Walk through ${tone.gold(`${documented} sourced memories`)} and ${tone.cyan(`${imagined} imagined futures`)}, then collect`,
        `  the stories that helped humanity grow into the crew's shared journal.`,
        '',
        rule('COMMANDS'),
        '',
        ...renderCommands(commandList(context)),
        '',
        rule(),
        `  ${tone.faint('48°51′ N  2°21′ E')}${' '.repeat(36)}${tone.faint('no colours? add ?plain')}`,
        '',
    ];
}

const axisColumn = (year: number) => 1 + Math.round(((year - 2006) / 40) * 76);
const marker = (event: TimelineEvent) =>
    event.year === 2026 ? bold(tone.gold('▲')) : event.kind === 'documented' ? tone.gold('●') : tone.cyan('◌');

function timelineAxis(): string[] {
    const labels = Array<string>(SCREEN_WIDTH).fill(' ');
    for (const year of [2006, 2016, 2026, 2036, 2046]) {
        const start = Math.min(SCREEN_WIDTH - 4, Math.max(0, axisColumn(year) - 2));
        [...String(year)].forEach((ch, i) => { labels[start + i] = ch; });
    }
    const axis = Array<string>(SCREEN_WIDTH - 1).fill(tone.faint('─'));
    for (const event of TIMELINE_EVENTS) axis[axisColumn(event.year)] = marker(event);
    return [tone.dim(labels.join('').trimEnd()), axis.join('')];
}

function timelineRow(event: TimelineEvent): string {
    const title = event.kind === 'documented' ? event.title : tone.cyan(event.title);
    return `  ${tone.amber(String(event.year))} ${marker(event)} ${padEnd(tone.dim(event.category), 14)}${padEnd(title, 38)}${tone.faint(event.id)}`;
}

export function timelineScreen({ host }: ScreenContext): string[] {
    const past = TIMELINE_EVENTS.filter(e => e.year <= 2026);
    const future = TIMELINE_EVENTS.filter(e => e.year > 2026);
    return [
        '',
        `  ${bold(tone.gold('THE LIVING TIMELINE'))}  ${tone.dim(`· ${TIMELINE_EVENTS.length} exhibits · 2006 ↔ 2046`)}`,
        '',
        ...timelineAxis(),
        center(`${tone.gold('●')} ${tone.dim('documented')}     ${tone.cyan('◌')} ${tone.dim('imagined')}     ${tone.gold('▲')} ${tone.dim('you are here · Paris 2026')}`),
        '',
        rule('THE RECENT PAST · 2006 — 2026'),
        ...past.map(timelineRow),
        '',
        rule('FUTURES WING · 2030 — 2046', tone.teal),
        ...future.map(timelineRow),
        '',
        `  ${tone.dim('read one →')} curl ${tone.amber(`${host}/exhibit/`)}${tone.faint('<id or year>')}`,
        '',
    ];
}

export function notFoundScreen(context: ScreenContext, path: string): string[] {
    return [
        '',
        `  ${tone.red('✕')} ${bold('Nothing is archived at')} ${tone.amber(path.slice(0, 50))}`,
        `  ${tone.dim('The archive answers these commands:')}`,
        '',
        ...renderCommands(commandList(context)),
        '',
    ];
}
