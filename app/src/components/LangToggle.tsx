import { EXPL_LANGS, setExplLang, useExplLang } from '../data/explanations';

/** ITA / AZE switch. It only changes the language of the Easy Explanations. */
export function LangToggle({ label = true }: { label?: boolean }) {
  const lang = useExplLang();
  return (
    <div className="lang-toggle">
      {label && <span className="muted small">Explanations language</span>}
      <div className="seg" role="group" aria-label="Explanations language">
        {EXPL_LANGS.map((l) => (
          <button key={l.id} className={lang === l.id ? 'on' : ''} aria-pressed={lang === l.id} onClick={() => setExplLang(l.id)}>
            <span aria-hidden>{l.flag}</span> {l.label}
          </button>
        ))}
      </div>
    </div>
  );
}
