import { Page } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { SECTIONS, chaptersOf, chapterById, sectionById } from '../data/syllabus';
import { questionsOfChapter, shuffle } from '../data/questions';
import { explanationOf } from '../data/explanations';
import { saveSession, loadSession } from '../data/storage';
import { go } from '../router';

export function ChapterList({ base, title }: { base: 'topics' | 'learn'; title: string }) {
  return (
    <Page title={title} back="">
      {SECTIONS.map((s) => (
        <section key={s.id}>
          <h2 className="section-title">{s.title}</h2>
          <div className="list">
            {chaptersOf(s.id).map((ch) => {
              const n = questionsOfChapter(ch.id).length;
              const has = !!explanationOf(ch.id);
              return (
                <a key={ch.id} className="card row" href={`#/${base}/${ch.id}`}>
                  <span>
                    <strong>{ch.title}</strong>
                    <small className="muted">
                      {base === 'topics' ? `${n} questions` : ''}
                      {base === 'topics' ? ' · ' : ''}
                      {has ? 'explanation ready' : 'explanation coming soon'}
                    </small>
                  </span>
                  <span className="chev">›</span>
                </a>
              );
            })}
          </div>
        </section>
      ))}
    </Page>
  );
}

export function startTopicTest(chapterId: string) {
  if (loadSession() && !confirm('You have a test in progress. Start a new one and discard it?')) return;
  const qids = shuffle(questionsOfChapter(chapterId)).map((q) => q.id);
  saveSession({
    mode: 'topic',
    chapter: chapterId,
    section: chapterById(chapterId)?.section,
    qids,
    chosen: qids.map(() => null),
    checked: qids.map(() => false),
    current: 0,
    startedAt: Date.now(),
  });
  go('quiz');
}

export function Learn({ chapterId, withTest }: { chapterId: string; withTest?: boolean }) {
  const ch = chapterById(chapterId);
  const base = withTest ? 'topics' : 'learn';
  if (!ch) return <Page title="Topic" back={base}>Unknown topic.</Page>;
  const text = explanationOf(ch.id);
  const n = questionsOfChapter(ch.id).length;

  return (
    <Page title={ch.title} back={base}>
      <p className="muted small">
        {sectionById(ch.section)?.title} · Workbook p. {ch.wbPage}
      </p>
      {text ? <Markdown text={text} /> : <p className="note">La spiegazione di questo tema non è ancora pronta.</p>}
      {withTest && (
        <div className="card final-test">
          <h3>Final test</h3>
          {n ? (
            <>
              <p className="muted">{n} questions · answer and explanation after each question</p>
              <button className="btn primary block" onClick={() => startTopicTest(ch.id)}>
                Start final test
              </button>
            </>
          ) : (
            <p className="muted">No questions for this topic yet.</p>
          )}
        </div>
      )}
    </Page>
  );
}
