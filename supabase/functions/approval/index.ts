// Used by the app's approval page (link in the admin email).
// POST {token, action: "info" | "approve" | "reject"}
// The token in the email is the authorization; it works once and only within 24 h.
import { admin, cors, json } from '../_shared/util.ts';
import { approveUser, rejectUser } from '../_shared/decide.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const { token = '', action = 'info' } = await req.json().catch(() => ({}));
  if (!UUID.test(token)) return json({ error: 'not_found' });

  const { data: p } = await admin().from('profiles').select('*').eq('approval_token', token).maybeSingle();
  if (!p || p.status !== 'pending') return json({ error: 'not_found' });

  const expired = Date.now() - new Date(p.requested_at).getTime() > 24 * 3600 * 1000;
  if (expired) {
    await rejectUser(p, true);
    return json({ error: 'expired', username: p.username });
  }

  const info = { username: p.username, email: p.email, requested_at: p.requested_at };
  if (action === 'info') return json(info);
  if (action === 'approve') {
    await approveUser(p);
    return json({ ...info, result: 'approved' });
  }
  if (action === 'reject') {
    await rejectUser(p);
    return json({ ...info, result: 'rejected' });
  }
  return json({ error: 'bad_action' }, 400);
});
