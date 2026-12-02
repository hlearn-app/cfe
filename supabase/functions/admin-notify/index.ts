// Called only by the database (secret header):
//   {job:"new", user_id}  -> email the admin with Confirm / Reject buttons
//   {job:"expire"}        -> reject requests older than 24 h and email those users
import { admin, appUrl, env, esc, json, mailHtml, sendMail } from '../_shared/util.ts';
import { rejectUser } from '../_shared/decide.ts';

Deno.serve(async (req) => {
  if (req.headers.get('x-job-secret') !== env('JOB_SECRET')) return json({ error: 'forbidden' }, 403);
  const body = await req.json().catch(() => ({}));
  const db = admin();

  if (body.job === 'new') {
    const { data: p } = await db.from('profiles').select('*').eq('id', body.user_id).single();
    if (!p || p.status !== 'pending') return json({ skipped: true });
    const link = (action: string) => `${appUrl()}/#/approve/${p.approval_token}/${action}`;
    const deadline = new Date(new Date(p.requested_at).getTime() + 24 * 3600 * 1000);
    await sendMail(
      env('ADMIN_EMAIL'),
      `CFE: nuovo utente da approvare – ${p.username}`,
      mailHtml(
        'Nuova richiesta di accesso',
        [
          `<b>Username:</b> ${esc(p.username)}`,
          `<b>Email:</b> ${esc(p.email)}`,
          `<b>Richiesta:</b> ${new Date(p.requested_at).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}`,
          `Se non decidi entro il <b>${deadline.toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}</b> (24 ore), la richiesta viene rifiutata automaticamente.`,
        ],
        [
          { label: '✓ Conferma utente', href: link('approve'), color: '#14915a' },
          { label: '✗ Rifiuta', href: link('reject'), color: '#d23c3c' },
        ],
      ),
    );
    return json({ sent: true });
  }

  if (body.job === 'expire') {
    const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { data: expired } = await db.from('profiles').select('*').eq('status', 'pending').lt('requested_at', cutoff);
    for (const p of expired ?? []) await rejectUser(p, true);
    return json({ expired: expired?.length ?? 0 });
  }

  return json({ error: 'unknown job' }, 400);
});
