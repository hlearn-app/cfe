import { useEffect, useRef, useState } from 'react';
import { Page, fmtTime } from '../components/Layout';
import { questionById, whyOf } from '../data/questions';
import { useExplLang } from '../data/explanations';
import { LangToggle } from '../components/LangToggle';
import { chapterById, sectionById, PASS_MARK } from '../data/syllabus';
import { loadSession, saveSession, saveAttempt, type ActiveSession, type Attempt } from '../data/storage';
import { go, replace } from '../router';

const TITLES = { exam: 'Exam Simulation', mini: 'Mini Exam', topic: 'Final Test', review: 'Review Mistakes' };

export function Quiz() {
  const lang = useExplLang();
  const [s, setS] = useState<ActiveSession | null>(loadSession);
  const [now, setNow] = useState(Date.now());
  const [showGrid, setShowGrid] = useState(false);
  const finished = useRef(false);

  const update = (next: ActiveSession) => {
    saveSession(next);
    setS(next);
  };

  const finish = (sess: ActiveSession) => {
    if (finished.current) return;
    finished.current = true;
    const answers = sess.qids.map((qid, i) => {
      const q = questionById(qid);
      const chosen = sess.chosen[i];
      return { qid, chapter: q?.chapter ?? '', chosen, correct: !!q && chosen === q.answer };
    });
    const score = answers.filter((a) => a.correct).length;
    const timed = sess.mode === 'exam' || sess.mode === 'mini';
    const attempt: Attempt = {
      id: crypto.randomUUID(),
      mode: sess.mode,
      section: sess.section,
      chapter: sess.chapter,
      date: new Date().toISOString(),
      durationSec: Math.min(Math.round((Date.now() - sess.startedAt) / 1000), sess.limitSec ?? Infinity),
      answers,
      score,
      total: answers.length,
      passed: timed ? score / answers.length >= PASS_MARK : undefined,
    };
    saveAttempt(attempt);
    saveSession(null);
    replace('result/' + attempt.id);
  };

  const remaining = s?.limitSec ? s.limitSec - (now - s.startedAt) / 1000 : undefined;

  useEffect(() => {
    if (!s?.limitSec) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [s?.limitSec]);

  useEffect(() => {
    if (s && remaining !== undefined && remaining <= 0) finish(s);
  });

  if (!s) {
    return (
      <Page title="Test" back="">
        <p className="muted">No test in progress.</p>
      </Page>
    );
  }

  const instant = s.mode === 'topic' || s.mode === 'review';
  const i = s.current;
  const q = questionById(s.qids[i]);
  const chosen = s.chosen[i];
  const checked = s.checked[i];
  const answeredCount = s.chosen.filter((c) => c !== null).length;
  const last = i === s.qids.length - 1;

  const choose = (k: number) => {
    if (instant && checked) return;
    const chosenArr = [...s.chosen];
    chosenArr[i] = k;
    update({ ...s, chosen: chosenArr });
  };
  const check = () => {
    const c = [...s.checked];
    c[i] = true;
    update({ ...s, checked: c });
  };
  const goTo = (n: number) => {
    update({ ...s, current: n });
    setShowGrid(false);
    window.scrollTo(0, 0);
  };
  const submit = () => {
    const blank = s.qids.length - answeredCount;
    const msg = blank ? `${blank} question(s) not answered. Submit anyway?` : 'Submit your answers?';
    if (confirm(msg)) finish(s);
  };
  const quit = () => {
    if (confirm('Leave this test? Your progress will be lost.')) {
      saveSession(null);
      go('');
    }
  };

  const where = s.chapter ? chapterById(s.chapter)?.title : s.section ? sectionById(s.section)?.title : '';
  const timer =
    remaining !== undefined ? <span className={'timer' + (remaining < 300 ? ' low' : '')}>{fmtTime(remaining)}</span> : undefined;

  return (
    <Page title={TITLES[s.mode]} right={timer}>
      <div className="quiz-head">
        <button className="btn link" onClick={quit}>
          Quit
        </button>
        <span className="muted small">{where}</span>
        {!instant && (
          <button className="btn link" onClick={() => setShowGrid(!showGrid)}>
            {answeredCount}/{s.qids.length} ▦
          </button>
        )}
      </div>
      <div className="progress">
        <div style={{ width: `${((i + 1) / s.qids.length) * 100}%` }} />
      </div>

      {showGrid && (
        <div className="grid card">
          {s.qids.map((_, n) => (
            <button key={n} className={'cell' + (s.chosen[n] !== null ? ' done' : '') + (n === i ? ' here' : '')} onClick={() => goTo(n)}>
              {n + 1}
            </button>
          ))}
        </div>
      )}

      {!q ? (
        <p className="note">This question is no longer in the bank.</p>
      ) : (
        <div className="question">
          <p className="qnum muted small">
            Question {i + 1} of {s.qids.length}
            {q.type === 'tf' ? ' · True/False' : ''}
          </p>
          <p className="qtext">{q.question}</p>
          <div className="options">
            {q.options.map((opt, k) => {
              let cls = 'option';
              if (chosen === k) cls += ' chosen';
              if (instant && checked) {
                if (k === q.answer) cls += ' right';
                else if (k === chosen) cls += ' wrong';
              }
              return (
                <button key={k} className={cls} onClick={() => choose(k)}>
                  {q.type === 'mc' && <span className="letter">{String.fromCharCode(65 + k)}</span>}
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {instant && checked && (
            <div className={'feedback ' + (chosen === q.answer ? 'ok' : 'ko')}>
              <strong>{chosen === q.answer ? 'Correct ✓' : `Wrong ✗ — correct answer: ${q.type === 'mc' ? String.fromCharCode(65 + q.answer) + '. ' : ''}${q.options[q.answer]}`}</strong>
              {q.why && (
                <>
                  <LangToggle label={false} />
                  <p>{whyOf(q, lang)}</p>
                </>
              )}
              {q.ref && <p className="muted small">📖 {q.ref}</p>}
              {q.uncertain && <p className="unverified small">⚠ Answer not verified on official sources</p>}
            </div>
          )}
        </div>
      )}

      <div className="quiz-nav">
        {!instant && (
          <button className="btn" disabled={i === 0} onClick={() => goTo(i - 1)}>
            ‹ Back
          </button>
        )}
        {instant && !checked ? (
          <button className="btn primary grow" disabled={chosen === null} onClick={check}>
            Check answer
          </button>
        ) : last ? (
          <button className="btn primary grow" onClick={instant ? () => finish(s) : submit}>
            {instant ? 'See results' : 'Submit'}
          </button>
        ) : (
          <button className="btn primary grow" onClick={() => goTo(i + 1)}>
            Next ›
          </button>
        )}
      </div>
      {!instant && !last && (
        <button className="btn link block" onClick={submit}>
          Submit now
        </button>
      )}
    </Page>
  );
}
