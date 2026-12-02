import { Page } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { SECTIONS, chaptersOf, chapterById, sectionById } from '../data/syllabus';
import { questionsOfChapter, shuffle } from '../data/questions';
import { explanationOf, useExplLang } from '../data/explanations';
import { saveSession, loadSession } from '../data/storage';
import { go } from '../router';
import { LangToggle } from '../components/LangToggle';

export function ChapterList({ base, title }: { base: 'topics' | 'learn'; title: string }) {
  const lang = useExplLang();
  return (
    <Page title={title} back="">
      <LangToggle />
      {SECTIONS.map((s) => (
        <section key={s.id}>
          <h2 className="section-title">{s.title}</h2>
          <div className="list">
            {chaptersOf(s.id).map((ch) => {
              const n = questionsOfChapter(ch.id).length;
              const has = !!explanationOf(ch.id, lang);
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

/** Exam tips page: body is the "tricks" row of the explanations table. */
export function Tricks() {
  const lang = useExplLang();
  const text = explanationOf('tricks', lang);
  return (
    <Page title="Tricks" back="">
      <LangToggle />
      {text ? (
        <Markdown text={text} />
      ) : (
        <p className="note">{lang === 'az' ? 'Tricks hələ hazır deyil.' : 'I tricks non sono ancora pronti.'}</p>
      )}
    </Page>
  );
}

export function Learn({ chapterId, withTest }: { chapterId: string; withTest?: boolean }) {
  const lang = useExplLang();
  const ch = chapterById(chapterId);
  const base = withTest ? 'topics' : 'learn';
  if (!ch) return <Page title="Topic" back={base}>Unknown topic.</Page>;
  const text = explanationOf(ch.id, lang);
  const n = questionsOfChapter(ch.id).length;

  return (
    <Page title={ch.title} back={base}>
      <p className="muted small">
        {sectionById(ch.section)?.title} · Workbook p. {ch.wbPage}
      </p>
      {withTest && (
        <div className="card topic-test">
          <h3>Topic test</h3>
          {n ? (
            <>
              <p className="muted">{n} questions · answer and explanation after each question</p>
              <button className="btn primary block" onClick={() => startTopicTest(ch.id)}>
                Start topic test
              </button>
            </>
          ) : (
            <p className="muted">No questions for this topic yet.</p>
          )}
        </div>
      )}
      <LangToggle label={false} />
      {text ? (
        <Markdown text={text} />
      ) : (
        <p className="note">{lang === 'az' ? 'Bu mövzunun izahı hələ hazır deyil.' : 'La spiegazione di questo tema non è ancora pronta.'}</p>
      )}
    </Page>
  );
}
