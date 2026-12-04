import { useEffect, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useT } from '../i18n/i18n';
import { LanguageSwitch } from '../i18n/LanguageSwitch';
import './routes.css';

/** Full-screen page shown over the (paused) game. Escape returns to the archive. */
export function RouteShell({ route, title, children }: { route: string; title: string; children: ReactNode }) {
    const navigate = useNavigate();
    const s = useT();
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') navigate('/'); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [navigate]);
    return (
        <div className="profile-page route-page" role="dialog" aria-modal="true" aria-label={title}>
            <div className="profile-inner">
                <header className="profile-head">
                    <Link to="/" className="profile-back">{s.routes.back}</Link>
                    <nav className="route-nav" aria-label={s.routes.navAria}>
                        <Link to="/timeline">/timeline</Link><Link to="/journal">/journal</Link><Link to="/capsule/2046">/capsule/2046</Link><Link to="/spin">/spin</Link><Link to="/profile">/profile</Link>
                    </nav>
                    <LanguageSwitch />
                    <span className="profile-route">{route}</span>
                </header>
                {children}
            </div>
        </div>
    );
}
