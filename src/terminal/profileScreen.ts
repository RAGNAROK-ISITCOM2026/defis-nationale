import { CATEGORIES, TIMELINE_EVENTS } from '../game/data/timelineEvents.ts';
import type { ChallengeResult } from '../game/achievements/challenges.ts';
import { POINTS, computeScore, rankFor, totalIn } from '../game/state/scoring.ts';
import type { CrewCounts } from '../journal/journalStore.ts';
import { GOLD_GRADIENT, bold, box, gradientMeter, numbered, padEnd, sideBySide, tone } from './ansi.ts';
import { MAX_YEAR, MIN_YEAR, capsuleChallenge } from './capsule.ts';
import { curlHint, hintLines, navBar, statusBar, totalCollections, type ScreenContext } from './screens.ts';
import { LOCALE, TEXT, WEB, type Lang } from './text.ts';
import type { Strings } from '../i18n/en.ts';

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

function identityPanels({ score }: CrewProgress, lang: Lang): string[] {
    const t = TEXT[lang].profile;
    const rankName = (title: string) => WEB[lang].ranks[title as keyof Strings['ranks']] ?? title;
    const rank = rankFor(score);
    const toNext = rank.next ? (score - rank.min) / (rank.next.min - rank.min) : 1;
    const nextLine = rank.next ? t.toNext((rank.next.min - score).toLocaleString(LOCALE[lang]), rankName(rank.next.title)) : t.highest;
    return sideBySide(
        { lines: [bold(t.crew), tone.dim(t.everyone), '', bold(tone.gold(rankName(rank.title)))], options: { title: numbered(1, t.traveller) } },
        { lines: [`${bold(tone.gold(score.toLocaleString(LOCALE[lang])))} ${tone.dim(t.pts)}`, '', gradientMeter(Math.round(toNext * 20), 20, GOLD_GRADIENT), tone.dim(nextLine)], options: { title: numbered(2, t.total) } },
    );
}

function fieldRows(collected: string[], lang: Lang): { line: string; isDone: boolean }[] {
    return CATEGORIES.map(category => {
        const total = totalIn(category);
        const found = TIMELINE_EVENTS.filter(event => event.category === category && collected.includes(event.id)).length;
        const isDone = found === total;
        const bonus = isDone ? tone.green(` ✓ +${POINTS.categoryComplete}`) : '';
        return { isDone, line: `${padEnd(WEB[lang].categories[category], 21)}${gradientMeter(Math.round((found / total) * 30), 30, GOLD_GRADIENT)} ${bold(String(found))}${tone.dim(`/${total}`)}${bonus}` };
    });
}

function statsPanel(progress: CrewProgress, counts: CrewCounts, fieldsDone: number, lang: Lang): string[] {
    const t = TEXT[lang].profile;
    const stat = (label: string, value: string) => `${tone.dim(label)} ${bold(value)}`;
    const line = [
        stat(t.discovered, `${progress.collected.length}/${TIMELINE_EVENTS.length}`),
        stat(t.inJournal, String(totalCollections(counts))),
        stat(t.challenges, String(progress.solvedYears.length)),
        stat(t.fieldsDone, `${fieldsDone}/${CATEGORIES.length}`),
    ].join(tone.faint('  ·  '));
    return box([line], { title: numbered(3, t.stats) });
}

/** The challenge reward as the questions really pay it, e.g. "+100" or "+100–150". */
function challengeReward(): string {
    const points = new Set<number>();
    for (let year = MIN_YEAR; year <= MAX_YEAR; year++) points.add(capsuleChallenge(year)?.points ?? 0);
    points.delete(0);
    const values = [...points].sort((a, b) => a - b);
    return values.length > 1 ? `+${values[0]}–${values[values.length - 1]}` : `+${values[0] ?? 0}`;
}

function pointsPanel(lang: Lang): string[] {
    const t = TEXT[lang].profile;
    const row = (points: string, what: string) => `${tone.gold(points.padStart(9))}  ${what}`;
    return box([
        row(`+${POINTS.discovery + POINTS.journal}`, `${t.newStory} ${tone.faint(t.journalPart(POINTS.discovery, POINTS.journal))}`),
        row(challengeReward(), t.solvedYear),
        row(`+${POINTS.categoryComplete}`, t.wholeField),
        row(`+${POINTS.allComplete}`, t.allStories(TIMELINE_EVENTS.length)),
    ], { title: numbered(5, t.earn) });
}

function profileBody(counts: CrewCounts, wins: CrewCounts, lang: Lang): string[] {
    const progress = crewProgress(counts, wins);
    const fields = fieldRows(progress.collected, lang);
    return [
        ...identityPanels(progress, lang),
        ...statsPanel(progress, counts, fields.filter(field => field.isDone).length, lang),
        ...box(fields.map(field => field.line), { title: numbered(4, TEXT[lang].profile.fields) }),
        ...pointsPanel(lang),
    ];
}

export function profileScreen(context: ScreenContext, { counts, wins }: ProfileView): string[] {
    const t = TEXT[context.lang].profile;
    const body = counts && wins
        ? profileBody(counts, wins, context.lang)
        : box([`${tone.red('✕')} ${tone.dim(t.unreachable)}`], { title: numbered(1, t.profile, tone.red) });
    return [
        statusBar(context, TEXT[context.lang].place.profile, counts),
        '',
        ...body,
        ...hintLines(tone.dim(t.collect), curlHint(context, '/journal', 'id=higgs')),
        ...hintLines(tone.dim(t.solve), curlHint(context, '/capsule/2046', 'answer=1')),
        ...navBar(context, 'profile'),
    ];
}
