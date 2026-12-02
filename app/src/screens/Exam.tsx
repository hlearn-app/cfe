import { Page, fmtTime } from '../components/Layout';
import { SECTIONS, sectionById, PASS_MARK } from '../data/syllabus';
import { questionsOfSection, shuffle } from '../data/questions';
import { saveSession, loadSession } from '../data/storage';
import { go } from '../router';

type ExamMode = 'exam' | 'mini';
const label = (m: ExamMode) => (m === 'exam' ? 'Exam Simulation' : 'Mini Exam');

/** Number of questions, time limit (sec) and bank size for a section */
export function examPlan(mode: ExamMode, sectionId: string) {
  const s = sectionById(sectionId)!;
  const target = mode === 'exam' ? s.examQuestions : s.miniQuestions;
  const secPerQ = (s.examMinutes * 60) / s.examQuestions;
  const available = questionsOfSection(s.id).length;
  const count = Math.min(target, available);
  return { section: s, target, count, available, limitSec: Math.round(count * secPerQ) };
}

export function ExamPicker({ mode }: { mode: ExamMode }) {
  return (
    <Page title={label(mode)} back="">
      <p className="muted">Choose a section. Like the real exam, each section is taken on its own.</p>
      <div className="list">
        {SECTIONS.map((s) => {
          const p = examPlan(mode, s.id);
          return (
            <a key={s.id} className="card row" href={`#/${mode}/${s.id}`}>
              <span>
                <strong>{s.title}</strong>
                <small className="muted">
                  {p.target} questions · {fmtTime(Math.round(p.target * ((s.examMinutes * 60) / s.examQuestions)))}
                </small>
              </span>
              <span className="chev">›</span>
            </a>
          );
        })}
      </div>
    </Page>
  );
}

export function ExamIntro({ mode, sectionId }: { mode: ExamMode; sectionId: string }) {
  if (!sectionById(sectionId)) return <Page title={label(mode)} back={mode}>Unknown section.</Page>;
  const p = examPlan(mode, sectionId);
  const short = p.count < p.target;

  const start = () => {
    if (loadSession() && !confirm('You have a test in progress. Start a new one and discard it?')) return;
    const qids = shuffle(questionsOfSection(p.section.id)).slice(0, p.count).map((q) => q.id);
    saveSession({
      mode,
      section: p.section.id,
      qids,
      chosen: qids.map(() => null),
      checked: qids.map(() => false),
      current: 0,
      startedAt: Date.now(),
      limitSec: p.limitSec,
    });
    go('quiz');
  };

  return (
    <Page title={label(mode)} back={mode}>
      <div className="card">
        <h2>{p.section.title}</h2>
        <ul className="facts">
          <li>
            <span>Questions</span>
            <strong>{p.count}</strong>
          </li>
          <li>
            <span>Time limit</span>
            <strong>{fmtTime(p.limitSec)}</strong>
          </li>
          <li>
            <span>To pass</span>
            <strong>{Math.round(PASS_MARK * 100)}%</strong>
          </li>
        </ul>
        <p className="muted small">Answers and explanations are shown only at the end. When time runs out the test is submitted automatically.</p>
        {short && p.available > 0 && (
          <p className="note">
            The bank has only {p.available} questions for this section (the {mode === 'exam' ? 'real exam' : 'Mini Exam'} has {p.target}). The time
            limit is scaled to the same pace.
          </p>
        )}
        {p.available === 0 ? (
          <p className="note">No questions for this section yet.</p>
        ) : (
          <button className="btn primary block" onClick={start}>
            Start
          </button>
        )}
      </div>
    </Page>
  );
}
