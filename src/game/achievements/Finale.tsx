import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { sfx } from './sound';
import { useT } from '../../i18n/i18n';

/** 2046: the archive reaches another dimension. The story pauses here… to be continued. */
export function Finale({ found, total, onClose }: { found: number; total: number; onClose: () => void }) {
    const s = useT();
    useEffect(() => { sfx.finale(); }, []);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="finale" role="dialog" aria-modal="true" aria-labelledby="finale-title">
            <div className="finale-universes" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => <i key={i} style={{ animationDelay: `${i * -2.3}s`, left: `${12 + ((i * 37) % 76)}%`, top: `${14 + ((i * 53) % 66)}%` }} />)}
            </div>
            <div className="finale-rift" aria-hidden="true"><i /><i /><i /></div>
            <div className="finale-copy">
                <p className="finale-year">{s.finale.year}</p>
                <h1 id="finale-title">{s.finale.title1}<br /><em>{s.finale.title2}</em></h1>
                <p>{s.finale.body}</p>
                <p className="finale-stats">{s.finale.stats(found, total)}</p>
                <p className="finale-tbc">{s.finale.tbc}</p>
                <p className="finale-next">{s.finale.next}</p>
                <div className="finale-actions">
                    <button onClick={onClose}>{s.finale.back}</button>
                    <Link to="/timeline" onClick={onClose}>{s.finale.timeline}</Link>
                </div>
            </div>
        </div>
    );
}
