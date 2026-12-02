// Username + password login. Looks up the email for the username (never returned to the caller),
// signs in, and returns a session only to approved users.
import { admin, anonClient, cors, json } from '../_shared/util.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  let username = '', password = '';
  try {
    ({ username = '', password = '' } = await req.json());
  } catch {
    return json({ error: 'invalid' }, 400);
  }
  if (!username || !password) return json({ error: 'invalid' }, 400);

  const { data: profile } = await admin()
    .from('profiles')
    .select('email, status')
    .ilike('username', username.replace(/[%_\\]/g, (c) => '\\' + c))
    .maybeSingle();
  if (!profile) return json({ error: 'invalid' });

  const { data, error } = await anonClient().auth.signInWithPassword({ email: profile.email, password });
  if (error || !data.session) {
    if (error?.message?.toLowerCase().includes('not confirmed')) return json({ error: 'pending_email' });
    return json({ error: 'invalid' });
  }
  // Password is right: now tell the user where their account stands.
  if (profile.status !== 'approved') return json({ error: profile.status });

  return json({ session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token } });
});
