import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { supabase, configured, callFunction, appUrl } from '../lib/supabase';
import { setQuestions, type Question } from '../data/questions';
import { setExplanations } from '../data/explanations';
import { initStorage, resetStorage } from '../data/storage';
import { useRoute, go } from '../router';
import { Approve } from './Approve';

export interface Profile {
  id: string;
  username: string;
  created_at: string;
}

const AuthCtx = createContext<{ profile: Profile; logout: () => Promise<void> } | null>(null);
export const useAuth = () => useContext(AuthCtx)!;

type Notice = { kind: 'ok' | 'err'; text: string } | null;

const STATUS_TEXT: Record<string, string> = {
  invalid: 'Wrong username or password.',
  pending_email: 'Please verify your email first: open the link we sent you.',
  pending: 'Your account is waiting for approval. You will get an email when it is approved.',
  rejected: 'Your request was not approved.',
};

/** Reads ?verified=1 / ?reset=1 from email links, then removes the query string */
function takeFlags() {
  const q = new URLSearchParams(window.location.search);
  const flags = { verified: q.has('verified'), reset: q.has('reset'), error: q.get('error_description') };
  if (window.location.search) window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  return flags;
}

/**
 * Nothing of the app is shown unless the user is logged in AND approved.
 * The database enforces the same rule (row level security), so the data is protected too.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [route] = useRoute();
  const [state, setState] = useState<'loading' | 'out' | 'in' | 'reset'>('loading');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  /** Check the current session; load content only for approved users */
  const enter = useCallback(async (flags?: { verified?: boolean }) => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setState('out');
      return;
    }
    const { data: p } = await supabase.from('profiles').select('id, username, created_at, status').maybeSingle();
    if (!p || p.status !== 'approved') {
      await supabase.auth.signOut();
      if (flags?.verified || p?.status === 'pending')
        setNotice({ kind: 'ok', text: 'Email verified! Your request has been sent for approval. You will get an email when your account is active.' });
      else if (p) setNotice({ kind: 'err', text: STATUS_TEXT[p.status] ?? STATUS_TEXT.invalid });
      setState('out');
      return;
    }
    const [qs, ex] = await Promise.all([supabase.from('questions').select('*'), supabase.from('explanations').select('chapter, lang, body')]);
    if (qs.error || ex.error) {
      setNotice({ kind: 'err', text: 'Could not load the content. Check your connection and try again.' });
      setState('out');
      return;
    }
    setQuestions(qs.data as Question[]);
    setExplanations(ex.data);
    await initStorage(p.id);
    setProfile({ id: p.id, username: p.username, created_at: p.created_at });
    setState('in');
  }, []);

  useEffect(() => {
    if (!configured) return;
    const flags = takeFlags();
    if (flags.error) setNotice({ kind: 'err', text: flags.error });
    (async () => {
      if (flags.reset) {
        const { data } = await supabase.auth.getSession();
        if (data.session) return setState('reset');
        setNotice({ kind: 'err', text: 'This reset link has expired or was opened on another device. Please request a new one.' });
      }
      if (flags.verified && !(await supabase.auth.getSession()).data.session)
        setNotice({ kind: 'ok', text: 'Email verified! Your request has been sent for approval. You will get an email when your account is active.' });
      await enter(flags);
    })();
  }, [enter]);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    resetStorage();
    setQuestions([]);
    setExplanations([]);
    setProfile(null);
    setState('out');
    go('');
  }, []);

  // The admin approval page works from the email link, with or without login
  if (route === 'approve') return <Approve />;

  if (!configured) return <AuthShell title="Setup needed"><p className="note">Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).</p></AuthShell>;
  if (state === 'loading') return <AuthShell title="CFE Exam Trainer"><p className="muted center">Loading…</p></AuthShell>;
  if (state === 'reset')
    return (
      <ResetPassword
        onDone={async () => {
          setNotice({ kind: 'ok', text: 'Password changed.' });
          await enter();
        }}
      />
    );
  if (state === 'out' || !profile) return <LoggedOut notice={notice} setNotice={setNotice} onLogin={() => enter()} />;

  return <AuthCtx.Provider value={{ profile, logout }}>{children}</AuthCtx.Provider>;
}

export function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="page home">
      <header className="hero">
        <div className="logo">CFE</div>
        <h1>{title}</h1>
        <p>Certified Fraud Examiner · 2026 exam</p>
      </header>
      <main>{children}</main>
    </div>
  );
}

function NoticeBox({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return <p className={notice.kind === 'ok' ? 'note ok' : 'note err'}>{notice.text}</p>;
}

function LoggedOut({ notice, setNotice, onLogin }: { notice: Notice; setNotice: (n: Notice) => void; onLogin: () => void }) {
  const [route] = useRoute();
  const view = route === 'signup' || route === 'forgot' ? route : 'login';
  return (
    <AuthShell title="CFE Exam Trainer">
      <NoticeBox notice={notice} />
      {view === 'login' && <Login setNotice={setNotice} onLogin={onLogin} />}
      {view === 'signup' && <Signup setNotice={setNotice} />}
      {view === 'forgot' && <Forgot setNotice={setNotice} />}
    </AuthShell>
  );
}

function Login({ setNotice, onLogin }: { setNotice: (n: Notice) => void; onLogin: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const r = await callFunction<{ session?: { access_token: string; refresh_token: string }; error?: string }>('login', {
        username: username.trim(),
        password,
      });
      if (r.session) {
        const { error } = await supabase.auth.setSession(r.session);
        if (error) throw error;
        onLogin();
      } else setNotice({ kind: 'err', text: STATUS_TEXT[r.error ?? 'invalid'] ?? STATUS_TEXT.invalid });
    } catch (err) {
      setNotice({ kind: 'err', text: (err as Error).message || 'Something went wrong.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Log in</h2>
      <label>
        Username
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" required />
      </label>
      <label>
        Password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
      </label>
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Logging in…' : 'Log in'}
      </button>
      <div className="form-links">
        <a href="#/forgot">Forgot password?</a>
        <a href="#/signup">Create an account</a>
      </div>
    </form>
  );
}

const USERNAME_RE = /^[A-Za-z0-9_.]{3,20}$/;

function Signup({ setNotice }: { setNotice: (n: Notice) => void }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const name = username.trim();
    if (!USERNAME_RE.test(name)) return setNotice({ kind: 'err', text: 'Username: 3–20 characters, only letters, numbers, _ and .' });
    if (password.length < 8) return setNotice({ kind: 'err', text: 'Password: at least 8 characters.' });
    if (password !== password2) return setNotice({ kind: 'err', text: 'The two passwords do not match.' });
    setBusy(true);
    try {
      const { data: free, error: e1 } = await supabase.rpc('username_available', { name });
      if (e1) throw e1;
      if (!free) return setNotice({ kind: 'err', text: 'This username is already taken.' });
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { username: name }, emailRedirectTo: appUrl() + '?verified=1' },
      });
      if (error) throw error;
      setDone(true);
    } catch (err) {
      setNotice({ kind: 'err', text: (err as Error).message || 'Something went wrong.' });
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <div className="card">
        <h2>Check your email</h2>
        <p>
          We sent a verification link to <strong>{email}</strong>. Open it to confirm your address.
        </p>
        <p className="muted small">After that, your request goes to the administrator. You will get an email when your account is approved (within 24 hours).</p>
        <a className="btn block center" href="#/">
          Back to log in
        </a>
      </div>
    );

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Create an account</h2>
      <label>
        Username
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" required />
      </label>
      <label>
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </label>
      <label>
        Password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
      </label>
      <label>
        Repeat password
        <input type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} autoComplete="new-password" required />
      </label>
      <p className="muted small">Every new account must be approved by the administrator before it can be used.</p>
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Creating…' : 'Sign up'}
      </button>
      <div className="form-links">
        <a href="#/">I already have an account</a>
      </div>
    </form>
  );
}

function Forgot({ setNotice }: { setNotice: (n: Notice) => void }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl() + '?reset=1' });
    setBusy(false);
    if (error) setNotice({ kind: 'err', text: error.message });
    else setSent(true);
  };

  if (sent)
    return (
      <div className="card">
        <h2>Check your email</h2>
        <p>If an account exists for {email}, you will receive a link to choose a new password. Open it on this device.</p>
        <a className="btn block center" href="#/">
          Back to log in
        </a>
      </div>
    );

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Reset password</h2>
      <label>
        Email of your account
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </label>
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Sending…' : 'Send reset link'}
      </button>
      <div className="form-links">
        <a href="#/">Back to log in</a>
      </div>
    </form>
  );
}

function ResetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setErr('Password: at least 8 characters.');
    if (password !== password2) return setErr('The two passwords do not match.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setErr(error.message);
    else onDone();
  };

  return (
    <AuthShell title="Choose a new password">
      {err && <p className="note err">{err}</p>}
      <form className="card form" onSubmit={submit}>
        <label>
          New password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        </label>
        <label>
          Repeat password
          <input type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} autoComplete="new-password" required />
        </label>
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </AuthShell>
  );
}
