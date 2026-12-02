import { useEffect, useState } from 'react';
import { callFunction } from '../lib/supabase';
import { useRoute } from '../router';
import { AuthShell } from './Auth';

interface Info {
  username?: string;
  email?: string;
  requested_at?: string;
  result?: 'approved' | 'rejected';
  error?: string;
}

/**
 * Admin page opened from the approval email (#/approve/<token>/<approve|reject>).
 * Asks for one more tap, so email link scanners cannot approve or reject by just opening the link.
 */
export function Approve() {
  const [, token = '', action = ''] = useRoute();
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    callFunction<Info>('approval', { token, action: 'info' })
      .then(setInfo)
      .catch((e) => setInfo({ error: e.message }));
  }, [token]);

  const decide = async (a: 'approve' | 'reject') => {
    setBusy(true);
    try {
      setInfo(await callFunction<Info>('approval', { token, action: a }));
    } catch (e) {
      setInfo({ error: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (!info) body = <p className="muted center">Caricamento…</p>;
  else if (info.result)
    body = (
      <p className={'note ' + (info.result === 'approved' ? 'ok' : 'err')}>
        {info.result === 'approved'
          ? `Utente ${info.username} confermato. Gli abbiamo inviato una mail.`
          : `Utente ${info.username} rifiutato. Gli abbiamo inviato una mail e l'account è stato eliminato.`}
      </p>
    );
  else if (info.error === 'expired') body = <p className="note err">Sono passate più di 24 ore: la richiesta di {info.username} è stata rifiutata automaticamente.</p>;
  else if (info.error === 'not_found') body = <p className="note err">Questa richiesta non esiste più, oppure è già stata decisa.</p>;
  else if (info.error) body = <p className="note err">Errore di connessione: riprova tra poco. ({info.error})</p>;
  else
    body = (
      <div className="card">
        <h2>Nuova richiesta di accesso</h2>
        <ul className="facts vertical">
          <li>
            <span>Username</span>
            <strong>{info.username}</strong>
          </li>
          <li>
            <span>Email</span>
            <strong>{info.email}</strong>
          </li>
          <li>
            <span>Richiesta</span>
            <strong>{info.requested_at && new Date(info.requested_at).toLocaleString('it-IT')}</strong>
          </li>
        </ul>
        <div className="quiz-nav static">
          <button className={'btn grow ' + (action === 'reject' ? 'danger-fill' : '')} disabled={busy} onClick={() => decide('reject')}>
            ✗ Rifiuta
          </button>
          <button className={'btn grow ' + (action !== 'reject' ? 'good-fill' : '')} disabled={busy} onClick={() => decide('approve')}>
            ✓ Conferma utente
          </button>
        </div>
      </div>
    );

  return <AuthShell title="Approvazione utente">{body}</AuthShell>;
}
