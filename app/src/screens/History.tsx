import { useState } from 'react';
import { Page, pct } from '../components/Layout';
import { loadHistory, mistakeIds, chapterStats, saveSession, loadSession, clearHistory, type Attempt } from '../data/storage';
import { SECTIONS, chapterById, PASS_MARK } from '../data/syllabus';
import { shuffle } from '../data/questions';
import { MODE_LABEL, attemptWhere } from './Result';
import { go } from '../router';

const SECTION_COLOR: Record<string, string> = { FSFC: 'var(--c1)', FILI: 'var(--c2)', FPD: 'var(--c3)' };

function ProgressChart({ history }: { history: Attempt[] }) {
  const exams = history.filter((a) => (a.mode === 'exam' || a.mode === 'mini') && a.section);
  if (exams.length < 1) return <p className="muted small">Take an Exam Simulation or Mini Exam to see your progress here.</p>;
  const W = 320, H = 170, L = 30, R = 8, T = 10, B = 22;
  const x = (i: number) => L + (exams.length === 1 ? (W - L - R) / 2 : (i / (exams.length - 1)) * (W - L - R));
  const y = (p: number) => T + (1 - p / 100) * (H - T - B);
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Score over time">
        {[0, 25, 50, 75, 100].map((p) => (
          <g key={p}>
            <line x1={L} x2={W - R} y1={y(p)} y2={y(p)} className={p === 75 ? 'passline' : 'gridline'} />
            <text x={L - 4} y={y(p) + 3} className="axis" textAnchor="end">
              {p}
            </text>
          </g>
        ))}
        <text x={W - R} y={y(75) - 3} className="axis" textAnchor="end">
          pass 75%
        </text>
        {SECTIONS.map((s) => {
          const pts = exams.map((a, i) => ({ a, i })).filter(({ a }) => a.section === s.id);
          if (!pts.length) return null;
          return (
            <g key={s.id} style={{ color: SECTION_COLOR[s.id] }}>
              <polyline fill="none" stroke="currentColor" strokeWidth={2} points={pts.map(({ a, i }) => `${x(i)},${y(pct(a.score, a.total))}`).join(' ')} />
              {pts.map(({ a, i }) => (
                <circle key={a.id} cx={x(i)} cy={y(pct(a.score, a.total))} r={a.mode === 'exam' ? 4 : 3} fill="currentColor">
                  <title>{`${MODE_LABEL[a.mode]} · ${pct(a.score, a.total)}%`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <div className="legend small">
        {SECTIONS.map((s) => (
          <span key={s.id}>
            <i style={{ background: SECTION_COLOR[s.id] }} /> {s.title}
          </span>
        ))}
      </div>
    </>
  );
}

export function History() {
  const [history, setHistory] = useState(loadHistory);
  const mistakes = mistakeIds(history);
  const weak = [...chapterStats(history).entries()]
    .filter(([id]) => chapterById(id))
    .sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total);

  const reviewMistakes = () => {
    if (loadSession() && !confirm('You have a test in progress. Start a new one and discard it?')) return;
    const qids = shuffle(mistakes);
    saveSession({ mode: 'review', qids, chosen: qids.map(() => null), checked: qids.map(() => false), current: 0, startedAt: Date.now() });
    go('quiz');
  };

  const reset = async () => {
    if (!confirm('Delete all your history? This cannot be undone.')) return;
    try {
      await clearHistory();
      setHistory([]);
    } catch {
      alert('Could not delete the history. Check your connection and try again.');
    }
  };

  return (
    <Page title="Your History" back="">
      <section>
        <h2 className="section-title">Progress</h2>
        <div className="card">
          <ProgressChart history={history} />
        </div>
      </section>

      <section>
        <h2 className="section-title">Review mistakes</h2>
        <div className="card">
          {mistakes.length ? (
            <>
              <p>
                <strong>{mistakes.length}</strong> question{mistakes.length > 1 ? 's' : ''} you got wrong last time. A question leaves this list when you answer it
                correctly.
              </p>
              <button className="btn primary block" onClick={reviewMistakes}>
                Practice my mistakes
              </button>
            </>
          ) : (
            <p className="muted small">No mistakes to review.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="section-title">Weak topics</h2>
        <div className="card">
          {weak.length ? (
            weak.map(([id, s]) => (
              <a key={id} className="bar-row link-row" href={`#/topics/${id}`}>
                <span className="small">{chapterById(id)!.title}</span>
                <div className="bar">
                  <div className={s.correct / s.total >= PASS_MARK ? 'good' : 'bad'} style={{ width: `${pct(s.correct, s.total)}%` }} />
                </div>
                <span className="small muted">{pct(s.correct, s.total)}%</span>
              </a>
            ))
          ) : (
            <p className="muted small">Answer some questions to see your weak topics.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="section-title">Attempts</h2>
        {history.length === 0 && <p className="muted small">No attempts yet.</p>}
        <div className="list">
          {[...history].reverse().map((a) => (
            <a key={a.id} className="card row" href={`#/result/${a.id}`}>
              <span>
                <strong>
                  {MODE_LABEL[a.mode]}
                  {a.passed !== undefined && <span className={'tag ' + (a.passed ? 'pass' : 'fail')}>{a.passed ? 'PASS' : 'FAIL'}</span>}
                </strong>
                <small className="muted">
                  {attemptWhere(a)} · {new Date(a.date).toLocaleDateString()}
                </small>
              </span>
              <span className="pctv">{pct(a.score, a.total)}%</span>
            </a>
          ))}
        </div>
        {history.length > 0 && (
          <button className="btn link block danger" onClick={reset}>
            Delete history
          </button>
        )}
      </section>
    </Page>
  );
}
