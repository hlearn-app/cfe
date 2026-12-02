// Uploads content/questions.json and content/explanations/*.md to Supabase.
// The content is NOT in the public app: only approved users can read it from the database.
//
// Needs CFE/.env.local (never commit it):
//   SUPABASE_URL=https://xxxx.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY=...
//
// Run from the CFE folder:  node scripts/upload-content.mjs
import { createClient } from '@supabase/supabase-js';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const envFile = join(root, '.env.local');
if (existsSync(envFile))
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in CFE/.env.local');
  process.exit(1);
}
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// Valid chapter ids come from the app's syllabus
const syllabus = readFileSync(join(root, 'app/src/data/syllabus.ts'), 'utf8');
const chapterIds = new Set([...syllabus.matchAll(/c\('\w+', '([a-z-]+)'/g)].map((m) => m[1]));

// ---- questions
const questions = JSON.parse(readFileSync(join(root, 'content/questions.json'), 'utf8'));
const problems = [];
const ids = new Set();
for (const q of questions) {
  const where = `question ${q.id ?? '(no id)'}`;
  if (!q.id || ids.has(q.id)) problems.push(`${where}: missing or duplicate id`);
  ids.add(q.id);
  if (!chapterIds.has(q.chapter)) problems.push(`${where}: unknown chapter "${q.chapter}"`);
  if (!['mc', 'tf'].includes(q.type)) problems.push(`${where}: type must be mc or tf`);
  if (!Array.isArray(q.options) || q.options.length < 2) problems.push(`${where}: options missing`);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options?.length ?? 0)) problems.push(`${where}: answer index out of range`);
}
if (problems.length) {
  console.error('Fix these before uploading:\n- ' + problems.join('\n- '));
  process.exit(1);
}

const rows = questions.map((q) => ({
  id: q.id,
  chapter: q.chapter,
  type: q.type,
  question: q.question,
  options: q.options,
  answer: q.answer,
  why: q.why ?? null,
  why_az: q.why_az ?? null,
  ref: q.ref ?? null,
  uncertain: !!q.uncertain,
}));
if (rows.length) {
  const { error } = await db.from('questions').upsert(rows);
  if (error) throw error;
}
// remove questions no longer in the file
const { data: existing, error: listErr } = await db.from('questions').select('id');
if (listErr) throw listErr;
const stale = existing.map((r) => r.id).filter((id) => !ids.has(id));
if (stale.length) {
  const { error } = await db.from('questions').delete().in('id', stale);
  if (error) throw error;
}
console.log(`Questions: ${rows.length} uploaded, ${stale.length} removed`);

// ---- explanations
// content/explanations/<lang>/<chapterId>.md  (lang: it = Italian, az = Azerbaijani)
const LANGS = ['it', 'az'];
const exp = [];
for (const lang of LANGS) {
  const dir = join(root, 'content/explanations', lang);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const chapter = f.replace(/\.md$/, '');
    // "tricks" = the exam tips page (Tricks in the main menu), not a chapter
    if (!chapterIds.has(chapter) && chapter !== 'tricks') {
      console.warn(`Skipping ${lang}/${f}: unknown chapter id`);
      continue;
    }
    exp.push({ chapter, lang, body: readFileSync(join(dir, f), 'utf8'), updated_at: new Date().toISOString() });
  }
}
if (exp.length) {
  const { error } = await db.from('explanations').upsert(exp, { onConflict: 'chapter,lang' });
  if (error) throw error;
}
const keep = new Set(exp.map((e) => `${e.chapter}|${e.lang}`));
const { data: existingExp, error: expErr } = await db.from('explanations').select('chapter, lang');
if (expErr) throw expErr;
const staleExp = (existingExp ?? []).filter((r) => !keep.has(`${r.chapter}|${r.lang}`));
for (const r of staleExp) await db.from('explanations').delete().eq('chapter', r.chapter).eq('lang', r.lang);
const count = (l) => exp.filter((e) => e.lang === l).length;
console.log(`Explanations: ${LANGS.map((l) => `${l} ${count(l)}`).join(', ')} uploaded, ${staleExp.length} removed`);
const missing = [...chapterIds].filter((c) => LANGS.some((l) => !keep.has(`${c}|${l}`)));
if (missing.length) console.log(`Still missing (in at least one language): ${missing.length} chapters`);
