import { CATEGORIES, TIMELINE_EVENTS } from '../game/data/timelineEvents.ts';
import type { ChallengeResult } from '../game/achievements/challenges.ts';
import { POINTS, computeScore, rankFor, totalIn } from '../game/state/scoring.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import { GOLD_GRADIENT, bold, box, gradientMeter, numbered, padEnd, sideBySide, tone } from './ansi.ts';
import { MAX_YEAR, MIN_YEAR, capsuleChallenge } from './capsule.ts';
import { hintLines, navBar, statusBar, totalCollections, type ScreenContext } from './screens.ts';

/**
 * /profile for curl. A terminal has no traveller of its own, so this is the
 * crew's profile: the shared journal counts as the crew's discoveries (and its
 * journal), and every capsule year the crew solved counts once. The points and
 * ranks are the web profile's own, from scoring.ts.
 */
export interface ProfileView { counts: CrewCounts | null; wins: CrewCounts | null }

interface CrewProgress { collected: string[]; solvedYears: number[]; score: number }

function crewProgress(counts: CrewCounts, wins: CrewCounts): CrewProgress {
    const collected = TIMELINE_EVENTS.filter(event => (counts[event.id] ?? 0) > 0).map(event => event.id);
    const solvedYears = Object.keys(wins).map(Number).filter(year => (wins[String(year)] ?? 0) > 0);
    const challenges: Record<string, ChallengeResult> = {};
    for (const year of solvedYears) {
        challenges[`capsule:${year}`] = { won: true, points: capsuleChallenge(year)?.points ?? 0, at: 0 };
    }
    const discovered = Object.fromEntries(collected.map(id => [id, 0]));
    return { collected, solvedYears, score: computeScore(discovered, collected, challenges) };
}

function identityPanels({ score }: CrewProgress): string[] {
    const rank = rankFor(score);
    const toNext = rank.next ? (score - rank.min) / (rank.next.min - rank.min) : 1;
    const nextLine = rank.next ? `${(rank.next.min - score).toLocaleString('en-GB')} pts to ${rank.next.title}` : 'highest rank reached';
    return sideBySide(
        { lines: [bold('THE CREW'), tone.dim('every curl and every museum visit'), '', bold(tone.gold(rank.title))], options: { title: numbered(1, 'TRAVELLER') } },
        { lines: [`${bold(tone.gold(score.toLocaleString('en-GB')))} ${tone.dim('pts')}`, '', gradientMeter(Math.round(toNext * 20), 20, GOLD_GRADIENT), tone.dim(nextLine)], options: { title: numbered(2, 'TOTAL SCORE') } },
    );
}

function fieldRows(collected: string[]): { line: string; isDone: boolean }[] {
    return CATEGORIES.map(category => {
        const total = totalIn(category);
        const found = TIMELINE_EVENTS.filter(event => event.category === category && collected.includes(event.id)).length;
        const isDone = found === total;
        const bonus = isDone ? tone.green(` ✓ +${POINTS.categoryComplete}`) : '';
        return { isDone, line: `${padEnd(category, 20)}${gradientMeter(Math.round((found / total) * 30), 30, GOLD_GRADIENT)} ${bold(String(found))}${tone.dim(`/${total}`)}${bonus}` };
    });
}

function statsPanel(progress: CrewProgress, counts: CrewCounts, fieldsDone: number): string[] {
    const stat = (label: string, value: string) => `${tone.dim(label)} ${bold(value)}`;
    const line = [
        stat('DISCOVERED', `${progress.collected.length}/${TIMELINE_EVENTS.length}`),
        stat('IN JOURNAL', String(totalCollections(counts))),
        stat('CHALLENGES', String(progress.solvedYears.length)),
        stat('FIELDS', `${fieldsDone}/${CATEGORIES.length}`),
    ].join(tone.faint('  ·  '));
    return box([line], { title: numbered(3, 'STATS') });
}

/** The challenge reward as the questions really pay it, e.g. "+100" or "+100–150". */
function challengeReward(): string {
    const points = new Set<number>();
    for (let year = MIN_YEAR; year <= MAX_YEAR; year++) points.add(capsuleChallenge(year)?.points ?? 0);
    points.delete(0);
    const values = [...points].sort((a, b) => a - b);
    return values.length > 1 ? `+${values[0]}–${values[values.length - 1]}` : `+${values[0] ?? 0}`;
}

function pointsPanel(): string[] {
    const row = (points: string, what: string) => `${tone.gold(points.padStart(9))}  ${what}`;
    return box([
        row(`+${POINTS.discovery + POINTS.journal}`, `a new story reaches the shared journal ${tone.faint(`(${POINTS.discovery} + ${POINTS.journal} journal)`)}`),
        row(challengeReward(), 'a capsule year whose challenge the crew solved'),
        row(`+${POINTS.categoryComplete}`, 'a whole field of discovery completed'),
        row(`+${POINTS.allComplete}`, `all ${TIMELINE_EVENTS.length} stories collected`),
    ], { title: numbered(5, 'HOW TO EARN POINTS') });
}

function profileBody(counts: CrewCounts, wins: CrewCounts): string[] {
    const progress = crewProgress(counts, wins);
    const fields = fieldRows(progress.collected);
    return [
        ...identityPanels(progress),
        ...statsPanel(progress, counts, fields.filter(field => field.isDone).length),
        ...box(fields.map(field => field.line), { title: numbered(4, 'FIELDS OF DISCOVERY') }),
        ...pointsPanel(),
    ];
}

export function profileScreen(context: ScreenContext, { counts, wins }: ProfileView): string[] {
    const body = counts && wins
        ? profileBody(counts, wins)
        : box([`${tone.red('✕')} ${tone.dim('The crew record is unreachable right now. Try again in a moment.')}`], { title: numbered(1, 'PROFILE', tone.red) });
    return [
        statusBar(context, 'PROFILE', counts),
        '',
        ...body,
        ...hintLines(tone.dim('collect →'), `curl ${tone.amber(`-d "id=higgs" ${context.origin}/journal`)}`),
        ...hintLines(tone.dim('solve   →'), `curl ${tone.amber(`-d "answer=1" ${context.origin}/capsule/2046`)}`),
        ...navBar('profile'),
    ];
}
