import type { ReactNode } from 'react';

export function Page({ title, back, children, right }: { title: string; back?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="page">
      <header className="topbar">
        {back !== undefined ? (
          <a className="back" href={'#/' + back} aria-label="Back">
            ‹
          </a>
        ) : (
          <span className="back-spacer" />
        )}
        <h1>{title}</h1>
        <span className="topbar-right">{right}</span>
      </header>
      <main>{children}</main>
    </div>
  );
}

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

export function fmtTime(sec: number) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
