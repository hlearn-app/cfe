// Sets up the Supabase project through the Management API (no Supabase CLI needed).
// Reads secrets from CFE/.env.local and never prints them.
//
//   node scripts/deploy-supabase.mjs check       -> verify .env.local and the token
//   node scripts/deploy-supabase.mjs db          -> create tables, rules, triggers, cron (once)
//   node scripts/deploy-supabase.mjs functions   -> deploy login, approval, admin-notify
//   node scripts/deploy-supabase.mjs secrets     -> set function secrets + connect the database to the functions
//   node scripts/deploy-supabase.mjs auth <app-url> -> set Site URL / redirect URLs
//   node scripts/deploy-supabase.mjs all         -> check, db, functions, secrets
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = {};
const envFile = join(root, '.env.local');
if (existsSync(envFile))
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }

const need = (...keys) => {
  const missing = keys.filter((k) => !env[k]);
  if (missing.length) {
    console.error('Mancano in .env.local: ' + missing.join(', '));
    process.exit(1);
  }
};

const REF = env.SUPABASE_PROJECT_REF;
const API = `https://api.supabase.com/v1/projects/${REF}`;
const headers = () => ({ Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}` });

async function api(method, path, body, extraHeaders = {}) {
  const isForm = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: { ...headers(), ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}), ...extraHeaders },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 500)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const sql = (query) => api('POST', '/database/query', { query });

async function check() {
  need('SUPABASE_PROJECT_REF', 'SUPABASE_ACCESS_TOKEN');
  const p = await fetch(API, { headers: headers() });
  if (!p.ok) throw new Error(`Token o Project ID non validi (${p.status})`);
  const info = await p.json();
  console.log(`OK: progetto "${info.name}" (${info.region}), stato ${info.status}`);
}

async function db() {
  const [{ exists }] = await sql(`select to_regclass('public.profiles') is not null as exists`);
  const dir = join(root, 'supabase/migrations');
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  if (exists) {
    console.log('Database: già creato.');
  } else {
    await sql(readFileSync(join(dir, files[0]), 'utf8'));
    console.log('Database: tabelle, regole di sicurezza, trigger e controllo ogni 15 min creati.');
  }
  // Later migrations are idempotent and are (re)applied every time.
  for (const f of files.slice(1)) {
    await sql(readFileSync(join(dir, f), 'utf8'));
    console.log(`Database: ${f} applicato.`);
  }
}

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

async function functions() {
  const fnRoot = join(root, 'supabase/functions');
  const shared = walk(join(fnRoot, '_shared'));
  for (const name of ['login', 'approval', 'admin-notify']) {
    const form = new FormData();
    form.append('metadata', JSON.stringify({ name, entrypoint_path: `${name}/index.ts`, verify_jwt: false }));
    for (const file of [...walk(join(fnRoot, name)), ...shared]) {
      const rel = relative(fnRoot, file).replace(/\\/g, '/');
      form.append('file', new Blob([readFileSync(file)], { type: 'application/typescript' }), rel);
    }
    await api('POST', `/functions/deploy?slug=${name}`, form);
    console.log(`Funzione pubblicata: ${name}`);
  }
}

async function secrets() {
  need('SUPABASE_URL', 'SMTP_USER', 'SMTP_PASS', 'ADMIN_EMAIL');
  // reuse the job secret already stored in the database, or create one
  const rows = await sql(`select value from private.config where key = 'job_secret'`);
  const jobSecret = rows[0]?.value ?? randomBytes(32).toString('hex');
  const appUrl = env.APP_URL || 'https://example.invalid';
  await api('POST', '/secrets', [
    { name: 'SMTP_HOST', value: env.SMTP_HOST || 'smtp.gmail.com' },
    { name: 'SMTP_PORT', value: env.SMTP_PORT || '465' },
    { name: 'SMTP_USER', value: env.SMTP_USER },
    { name: 'SMTP_PASS', value: env.SMTP_PASS.replace(/\s+/g, '') },
    { name: 'MAIL_FROM', value: `CFE Exam Trainer <${env.SMTP_USER}>` },
    { name: 'ADMIN_EMAIL', value: env.ADMIN_EMAIL },
    { name: 'APP_URL', value: appUrl },
    { name: 'JOB_SECRET', value: jobSecret },
  ]);
  const fnUrl = `${env.SUPABASE_URL.replace(/\/$/, '')}/functions/v1`;
  await sql(
    `insert into private.config (key, value) values ('functions_url', '${fnUrl}'), ('job_secret', '${jobSecret}')
     on conflict (key) do update set value = excluded.value`,
  );
  console.log(`Segreti impostati (APP_URL = ${appUrl}). Database collegato alle funzioni.`);
}

async function auth(appUrl) {
  if (!appUrl) throw new Error('Uso: node scripts/deploy-supabase.mjs auth https://utente.github.io/cfe/');
  await api('PATCH', '/config/auth', { site_url: appUrl, uri_allow_list: `${appUrl},${appUrl}**,http://localhost:5173/**` });
  console.log(`Auth: Site URL e Redirect URL = ${appUrl}`);
}

const step = process.argv[2] ?? 'check';
try {
  if (step === 'check') await check();
  else if (step === 'db') await db();
  else if (step === 'functions') await functions();
  else if (step === 'secrets') await secrets();
  else if (step === 'auth') await auth(process.argv[3]);
  else if (step === 'all') {
    await check();
    await db();
    await functions();
    await secrets();
  } else throw new Error('Passo sconosciuto: ' + step);
} catch (e) {
  console.error('ERRORE: ' + e.message);
  process.exit(1);
}
