import { useState } from 'react';
import { Page, pct, fmtTime } from '../components/Layout';
import { loadHistory, type Attempt } from '../data/storage';
import { questionById, whyOf } from '../data/questions';
import { useExplLang } from '../data/explanations';
import { LangToggle } from '../components/LangToggle';
import { chapterById, sectionById, PASS_MARK } from '../data/syllabus';

export const MODE_LABEL = { exam: 'Exam Simulation', mini: 'Mini Exam', topic: 'Topic test', review: 'Review mistakes' } as const;

export function attemptWhere(a: Attempt) {
  return a.chapter ? chapterById(a.chapter)?.title : a.section ? sectionById(a.section)?.title : 'Mixed';
}

export function Result({ attemptId }: { attemptId?: string }) {
  const a = loadHistory().find((x) => x.id === attemptId);
  const lang = useExplLang();
  const [filter, setFilter] = useState<'all' | 'wrong'>('wrong');
  if (!a) return <Page title="Result" back="history">Attempt not found.</Page>;

  const byChapter = new Map<string, { c: number; t: number }>();
  for (const r of a.answers) {
    const s = byChapter.get(r.chapter) ?? { c: 0, t: 0 };
    s.t++;
    if (r.correct) s.c++;
    byChapter.set(r.chapter, s);
  }
  const chapters = [...byChapter.entries()].sort((x, y) => x[1].c / x[1].t - y[1].c / y[1].t);
  const list = a.answers.map((r, i) => ({ r, i })).filter(({ r }) => filter === 'all' || !r.correct);

  return (
    <Page title={MODE_LABEL[a.mode]} back="">
      <div className={'card score ' + (a.passed === undefined ? '' : a.passed ? 'pass' : 'fail')}>
        {a.passed !== undefined && <div className="verdict">{a.passed ? 'PASS' : 'FAIL'}</div>}
        <div className="big">{pct(a.score, a.total)}%</div>
        <div>
          {a.score} / {a.total} correct
          {a.passed !== undefined && <span className="muted"> · pass mark {Math.round(PASS_MARK * 100)}%</span>}
        </div>
        <div className="muted small">
          {attemptWhere(a)} · {fmtTime(a.durationSec)} · {new Date(a.date).toLocaleString()}
        </div>
      </div>

      {chapters.length > 1 && (
        <section>
          <h2 className="section-title">Score by topic</h2>
          <div className="card">
            {chapters.map(([id, s]) => (
              <div key={id} className="bar-row">
                <span className="small">{chapterById(id)?.title ?? id}</span>
                <div className="bar">
                  <div className={pct(s.c, s.t) >= 75 ? 'good' : 'bad'} style={{ width: `${pct(s.c, s.t)}%` }} />
                </div>
                <span className="small muted">
                  {s.c}/{s.t}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="section-head">
          <h2 className="section-title">Review</h2>
          <div className="seg">
            <button className={filter === 'wrong' ? 'on' : ''} onClick={() => setFilter('wrong')}>
              Wrong
            </button>
            <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>
              All
            </button>
          </div>
        </div>
        <LangToggle />
        {list.length === 0 && <p className="muted">No wrong answers. 🎉</p>}
        {list.map(({ r, i }) => {
          const q = questionById(r.qid);
          if (!q) return null;
          const L = (k: number) => (q.type === 'mc' ? String.fromCharCode(65 + k) + '. ' : '');
          return (
            <div key={i} className={'card review ' + (r.correct ? 'ok' : 'ko')}>
              <p className="muted small">
                {i + 1}. {chapterById(q.chapter)?.title}
              </p>
              <p className="qtext">{q.question}</p>
              <p className="small">
                Your answer: <strong>{r.chosen === null ? '— (blank)' : L(r.chosen) + q.options[r.chosen]}</strong>
              </p>
              {!r.correct && (
                <p className="small">
                  Correct: <strong>{L(q.answer) + q.options[q.answer]}</strong>
                </p>
              )}
              {q.why && <p className="small">{whyOf(q, lang)}</p>}
              {q.ref && <p className="muted small">📖 {q.ref}</p>}
              {q.uncertain && <p className="unverified small">⚠ Answer not verified on official sources</p>}
            </div>
          );
        })}
      </section>
    </Page>
  );
}
