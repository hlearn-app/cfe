import { Page, pct } from '../components/Layout';
import { useAuth } from '../auth/Auth';
import { loadHistory } from '../data/storage';

export function Profile() {
  const { profile, logout } = useAuth();
  const h = loadHistory();
  const answered = h.reduce((n, a) => n + a.total, 0);
  const correct = h.reduce((n, a) => n + a.score, 0);

  return (
    <Page title="Profile" back="">
      <div className="card center">
        <div className="avatar">{profile.username.slice(0, 1).toUpperCase()}</div>
        <h2>{profile.username}</h2>
        <p className="muted small">Member since {new Date(profile.created_at).toLocaleDateString()}</p>
        <ul className="facts">
          <li>
            <span>Tests</span>
            <strong>{h.length}</strong>
          </li>
          <li>
            <span>Answers</span>
            <strong>{answered}</strong>
          </li>
          <li>
            <span>Correct</span>
            <strong>{pct(correct, answered)}%</strong>
          </li>
        </ul>
      </div>
      <button className="btn block danger" onClick={logout}>
        Log out
      </button>
    </Page>
  );
}
