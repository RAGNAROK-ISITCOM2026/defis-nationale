import { LANGS, setLang, useLang, useT } from './i18n';
import './language-switch.css';

/**
 * Compact FR / EN toggle shown in the top bar and on every archive page.
 * Switching is instant: no reload, and progress is left untouched.
 */
export function LanguageSwitch({ className = '' }: { className?: string }) {
    const lang = useLang();
    const s = useT();
    return (
        <div className={`lang-switch ${className}`} role="group" aria-label={s.lang.label}>
            {LANGS.map(code => (
                <button key={code} type="button" lang={code} className={code === lang ? 'is-active' : ''}
                    aria-pressed={code === lang} aria-label={s.lang[code]} title={s.lang[code]}
                    onClick={() => setLang(code)}>
                    {s.lang.short[code]}
                </button>
            ))}
            <i className={`lang-switch-glow is-${lang}`} aria-hidden="true" />
        </div>
    );
}
