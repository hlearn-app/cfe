import { createClient } from 'npm:@supabase/supabase-js@2';
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts';

export const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`Missing secret ${k}`);
  return v;
};

/** Admin client (service role): bypasses row level security. Server only. */
export const admin = () =>
  createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });

export const anonClient = () =>
  createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Send one email over SMTP (port 465, TLS). Works with Gmail (app password) or any SMTP provider. */
export async function sendMail(to: string, subject: string, html: string) {
  const client = new SMTPClient({
    connection: {
      hostname: env('SMTP_HOST'),
      port: Number(Deno.env.get('SMTP_PORT') ?? 465),
      tls: true,
      auth: { username: env('SMTP_USER'), password: env('SMTP_PASS') },
    },
  });
  try {
    await client.send({ from: env('MAIL_FROM'), to, subject, html, content: 'auto' });
  } finally {
    await client.close();
  }
}

/** Simple email layout with optional buttons */
export function mailHtml(title: string, lines: string[], buttons: { label: string; href: string; color: string }[] = []) {
  const btns = buttons
    .map(
      (b) =>
        `<a href="${esc(b.href)}" style="display:inline-block;padding:12px 22px;margin:6px 8px 6px 0;border-radius:10px;background:${b.color};color:#fff;text-decoration:none;font-weight:600">${esc(b.label)}</a>`,
    )
    .join('');
  return `<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:520px;margin:auto;padding:20px;color:#1c1e26">
  <div style="display:inline-block;background:#1f5eff;color:#fff;font-weight:800;padding:8px 12px;border-radius:10px">CFE</div>
  <h2 style="margin:16px 0 8px">${esc(title)}</h2>
  ${lines.map((l) => `<p style="margin:8px 0;line-height:1.5">${l}</p>`).join('')}
  <div style="margin-top:16px">${btns}</div>
</div>`;
}

export const appUrl = () => env('APP_URL').replace(/\/$/, '');
