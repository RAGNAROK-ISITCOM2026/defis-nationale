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

export interface Gallery { name: string; room: string }

/**
 * The museum gallery an exhibit stands in, by its place on the timeline. Shared
 * by the web exhibit page and the curl exhibit screen, so both name the same room.
 */
export function galleryOf(event: TimelineEvent): Gallery {
    const index = TIMELINE_EVENTS.indexOf(event);
    if (index < 8) return { name: 'Digital Dawn gallery', room: 'first room' };
    if (index < 16) return { name: 'Intelligence Age gallery', room: 'second room' };
    return { name: 'Futures wing', room: 'last room' };
}
