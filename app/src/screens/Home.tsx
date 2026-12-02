import { loadSession } from '../data/storage';
import { QUESTIONS } from '../data/questions';
import { useAuth } from '../auth/Auth';
import { LangToggle } from '../components/LangToggle';

const MENU = [
  { href: 'exam', title: 'Exam Simulation', sub: 'Full section, real time limit, 75% to pass', icon: '🎓' },
  { href: 'mini', title: 'Mini Exam', sub: '30 / 30 / 18 questions, same pace as the exam', icon: '⏱️' },
  { href: 'topics', title: 'Topic Questions', sub: 'Take a topic test, theory below', icon: '🎯' },
  { href: 'learn', title: 'Easy Explanation of Topics', sub: 'Simple explanations with examples', icon: '💡' },
  { href: 'tricks', title: 'Tricks', sub: 'Shortcuts and patterns to read before the exam', icon: '🧠' },
  { href: 'history', title: 'Your History', sub: 'Attempts, weak topics, mistakes, progress', icon: '📈' },
];

export function Home() {
  const active = loadSession();
  const { profile } = useAuth();
  return (
    <div className="page home">
      <a className="profile-chip" href="#/profile" aria-label="Profile">
        <span className="avatar sm">{profile.username.slice(0, 1).toUpperCase()}</span>
        {profile.username}
      </a>
      <header className="hero">
        <div className="logo">CFE</div>
        <h1>CFE Exam Trainer</h1>
        <p>Certified Fraud Examiner · 2026 exam</p>
      </header>
      <main>
        <LangToggle />
        {active && (
          <a className="resume card" href="#/quiz">
            <strong>Resume your {active.mode === 'mini' ? 'Mini Exam' : active.mode === 'exam' ? 'Exam Simulation' : 'test'}</strong>
            <span>
              Question {active.current + 1} of {active.qids.length} →
            </span>
          </a>
        )}
        <nav className="menu">
          {MENU.map((m) => (
            <a key={m.href} className="menu-item card" href={'#/' + m.href}>
              <span className="menu-icon" aria-hidden>
                {m.icon}
              </span>
              <span className="menu-text">
                <strong>{m.title}</strong>
                <small>{m.sub}</small>
              </span>
              <span className="chev">›</span>
            </a>
          ))}
        </nav>
        <p className="muted center small">{QUESTIONS.length} questions in the bank</p>
      </main>
    </div>
  );
}
