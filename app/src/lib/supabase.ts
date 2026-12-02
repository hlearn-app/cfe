import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const configured = !!url && !!anonKey;

// PKCE puts ?code=... in the query string, so it does not clash with the #/ routes.
export const supabase = createClient(url ?? 'http://localhost', anonKey ?? 'missing', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** The app's public address, used in email links */
export const appUrl = () => window.location.origin + window.location.pathname;

/** Call an edge function that does not need a logged-in user */
export async function callFunction<T>(name: string, body: unknown): Promise<T> {
  const res = await fetch(`${url}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: anonKey ?? '', Authorization: `Bearer ${anonKey}` },
    body: JSON.stringify(body),
  });
  if (!res.ok && res.status >= 500) throw new Error('Server error, please try again.');
  return res.json();
}
