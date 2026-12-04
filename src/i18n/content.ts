import { useCallback } from 'react';
import { TIMELINE_EVENTS, type TimelineEvent } from '../game/data/timelineEvents';
import type { Challenge } from '../game/achievements/challenges';
import { getLang, useLang, type Lang } from './i18n';
import type { Strings } from './en';
import { EVENTS_FR } from './content.fr';

/**
 * Translated achievement content. Ids, years, categories (used as keys) and
 * progress stay the same in every language; only the visible texts change.
 */
export function localizeEvent(event: TimelineEvent, lang: Lang = getLang()): TimelineEvent {
    if (lang === 'en') return event;
    const text = EVENTS_FR[event.id];
    return text ? { ...event, ...text, highlights: text.highlights ?? event.highlights } : event;
}

/** Hook: a function that returns events in the visitor's language. */
export function useLocalize() {
    const lang = useLang();
    return useCallback((event: TimelineEvent) => localizeEvent(event, lang), [lang]);
}

const titleOf = (id: string, lang: Lang) => {
    const event = TIMELINE_EVENTS.find(e => e.id === id);
    return event ? localizeEvent(event, lang).title : id;
};

/**
 * Visible texts of a challenge. Options are stored as language-neutral values
 * (a year, an event id or a category key), so answers keep working after a switch.
 */
export function challengeText(challenge: Challenge, s: Strings, lang: Lang) {
    const event = TIMELINE_EVENTS.find(e => e.id === challenge.eventId);
    const title = event ? localizeEvent(event, lang).title : '';
    const label = (option: string) => {
        if (challenge.kind === 'first') return titleOf(option, lang);
        if (challenge.kind === 'field') return s.categories[option as keyof Strings['categories']] ?? option;
        return option;
    };
    let prompt: string;
    switch (challenge.kind) {
        case 'year': prompt = s.challenge.year(title); break;
        case 'first': prompt = s.challenge.first; break;
        case 'field': prompt = s.challenge.field(title); break;
        default: prompt = s.challenge.hunt(s.categoriesInline[challenge.category], challenge.seconds);
    }
    return { prompt, label };
}

