import { useEffect, useState } from 'react';
import type { Challenge } from './challenges';
import { sfx } from './sound';
import { AchievementPicture } from './AchievementPicture';
import { useLang, useT } from '../../i18n/i18n';
import { challengeText } from '../../i18n/content';

type Props = {
    challenge: Challenge;
    /** Quiz answered: won or lost. */
    onResult: (won: boolean) => void;
    /** Hunt accepted (the timer starts) or declined. */
    onHunt: (accepted: boolean) => void;
    onClose: () => void;
};

/** A pop-up "chrono challenge": a quick quiz or a timed hunt across the galleries. */
export function ChallengeCard({ challenge, onResult, onHunt, onClose }: Props) {
    const [picked, setPicked] = useState<string | null>(null);
    const s = useT();
    const text = challengeText(challenge, s, useLang());
    const quiz = challenge.kind !== 'hunt' ? challenge : null;
    const correct = quiz && picked === quiz.answer;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && (picked || challenge.kind === 'hunt')) onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [picked, challenge.kind, onClose]);

    const choose = (option: string) => {
        if (!quiz || picked) return;
        setPicked(option);
        const won = option === quiz.answer;
        if (won) sfx.right(); else sfx.wrong();
        onResult(won);
    };

    return (
        <div className="challenge-stage">
            <article className={`challenge-card kind-${challenge.kind}`} role="dialog" aria-modal="true" aria-labelledby="challenge-title">
                <p className="challenge-tag"><span>⟁</span> {s.challenge.tag} <b>+{challenge.points}</b></p>
                {challenge.kind === 'hunt'
                    ? <div className="challenge-icon" aria-hidden="true">⏳</div>
                    : <AchievementPicture id={challenge.eventId} className="challenge-picture" />}
                <h2 id="challenge-title">{text.prompt}</h2>
                {quiz && <div className={`challenge-options${quiz.options.length === 2 ? ' is-pair' : ''}`}>
                    {quiz.options.map(option => (
                        <button key={option} disabled={!!picked} onClick={() => choose(option)}
                            className={picked ? (option === quiz.answer ? 'is-right' : option === picked ? 'is-wrong' : '') : ''}>{text.label(option)}</button>
                    ))}
                </div>}
                {quiz && picked && <p className={`challenge-verdict ${correct ? 'won' : 'lost'}`} aria-live="polite">
                    {correct ? s.challenge.correct(quiz.points) : s.challenge.wrong(text.label(quiz.answer))}
                </p>}
                {challenge.kind === 'hunt' && <p className="challenge-hint">{s.challenge.huntHint(s.categoriesInline[challenge.category])}</p>}
                <div className="challenge-actions">
                    {challenge.kind === 'hunt'
                        ? <><button className="challenge-go" onClick={() => onHunt(true)}>{s.challenge.accept(challenge.seconds)}</button><button onClick={() => onHunt(false)}>{s.challenge.notNow}</button></>
                        : picked && <button className="challenge-go" onClick={onClose}>{s.challenge.back}</button>}
                </div>
            </article>
        </div>
    );
}
