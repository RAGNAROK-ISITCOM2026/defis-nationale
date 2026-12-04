import { TIMELINE_EVENTS, type TimelineEvent } from './timelineEvents.ts';

/** Resolves an exhibit by its id ("higgs") or its year ("2012"). */
export function findExhibit(token: string): TimelineEvent | undefined {
    const wanted = token.trim().toLowerCase();
    return TIMELINE_EVENTS.find(event => event.id === wanted || String(event.year) === wanted);
}

/** The exhibit a time jump lands on: the latest one at or before the year. */
export function exhibitForYear(year: number): TimelineEvent {
    const reached = TIMELINE_EVENTS.filter(event => event.year <= year);
    return reached.length ? reached[reached.length - 1] : TIMELINE_EVENTS[0];
}

/**
 * Which museum gallery an exhibit stands in (0 first room, 1 second, 2 last),
 * by its place on the timeline. Names live with each language's strings.
 */
export function galleryIndex(event: TimelineEvent): 0 | 1 | 2 {
    const index = TIMELINE_EVENTS.indexOf(event);
    return index < 8 ? 0 : index < 16 ? 1 : 2;
}
