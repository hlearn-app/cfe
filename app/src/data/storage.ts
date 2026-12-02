import type { SectionId } from './syllabus';
import { questionById } from './questions';
import { supabase } from '../lib/supabase';

export type Mode = 'exam' | 'mini' | 'topic' | 'review';

export interface AnswerRecord {
  qid: string;
  chapter: string;
  /** index chosen, or null when left blank */
  chosen: number | null;
  correct: boolean;
}

export interface Attempt {
  id: string;
  mode: Mode;
  section?: SectionId;
  chapter?: string;
  date: string; // ISO
  durationSec: number;
  answers: AnswerRecord[];
  score: number; // correct count
  total: number;
  passed?: boolean; // exam / mini only
}

/** A quiz in progress, kept on this device so a reload or a locked phone does not lose it */
export interface ActiveSession {
  mode: Mode;
  section?: SectionId;
  chapter?: string;
  qids: string[];
  chosen: (number | null)[];
  /** topic/review: which questions were already checked */
  checked: boolean[];
  current: number;
  startedAt: number; // ms
  /** time limit in seconds, absent = no timer */
  limitSec?: number;
}

// ---------------------------------------------------------------- per-user state
let userId = '';
let history: Attempt[] = [];

const sessionKey = () => `cfe.session.v2.${userId}`;
const unsyncedKey = () => `cfe.unsynced.v1.${userId}`;

// a row of the attempts table
interface Row {
  id: string;
  mode: Mode;
  section: string | null;
  chapter: string | null;
  created_at: string;
  duration_sec: number;
  answers: AnswerRecord[];
  score: number;
  total: number;
  passed: boolean | null;
}

const fromRow = (r: Row): Attempt => ({
  id: r.id,
  mode: r.mode,
  section: (r.section ?? undefined) as SectionId | undefined,
  chapter: r.chapter ?? undefined,
  date: r.created_at,
  durationSec: r.duration_sec,
  answers: r.answers,
  score: r.score,
  total: r.total,
  passed: r.passed ?? undefined,
});

const toRow = (a: Attempt) => ({
  id: a.id,
  mode: a.mode,
  section: a.section ?? null,
  chapter: a.chapter ?? null,
  created_at: a.date,
  duration_sec: a.durationSec,
  answers: a.answers,
  score: a.score,
  total: a.total,
  passed: a.passed ?? null,
});

function readUnsynced(): Attempt[] {
  try {
    return JSON.parse(localStorage.getItem(unsyncedKey()) || '[]');
  } catch {
    return [];
  }
}
const writeUnsynced = (list: Attempt[]) =>
  list.length ? localStorage.setItem(unsyncedKey(), JSON.stringify(list)) : localStorage.removeItem(unsyncedKey());

/** Load the logged-in user's history; retry any attempt that could not be saved earlier (e.g. offline). */
export async function initStorage(uid: string) {
  userId = uid;
  const pending = readUnsynced();
  if (pending.length) {
    const { error } = await supabase.from('attempts').upsert(pending.map(toRow));
    if (!error) writeUnsynced([]);
  }
  const { data, error } = await supabase.from('attempts').select('*').order('created_at');
  if (error) throw error;
  const saved = (data as Row[]).map(fromRow);
  const ids = new Set(saved.map((a) => a.id));
  history = [...saved, ...readUnsynced().filter((a) => !ids.has(a.id))];
}

export function resetStorage() {
  userId = '';
  history = [];
}

export function loadHistory(): Attempt[] {
  return [...history];
}

export function saveAttempt(a: Attempt) {
  history.push(a);
  supabase
    .from('attempts')
    .insert(toRow(a))
    .then(({ error }) => {
      if (error) writeUnsynced([...readUnsynced(), a]);
    });
}

export async function clearHistory() {
  const { error } = await supabase.from('attempts').delete().eq('user_id', userId);
  if (error) throw error;
  writeUnsynced([]);
  history = [];
}

export function loadSession(): ActiveSession | null {
  if (!userId) return null;
  try {
    return JSON.parse(localStorage.getItem(sessionKey()) || 'null');
  } catch {
    return null;
  }
}

export function saveSession(s: ActiveSession | null) {
  if (s) localStorage.setItem(sessionKey(), JSON.stringify(s));
  else localStorage.removeItem(sessionKey());
}

/** Questions whose most recent answer was wrong (or blank). */
export function mistakeIds(list: Attempt[]): string[] {
  const last = new Map<string, boolean>();
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
  for (const att of sorted) for (const r of att.answers) last.set(r.qid, r.correct);
  return [...last.entries()].filter(([id, ok]) => !ok && questionById(id)).map(([id]) => id);
}

/** Correct / total per chapter across all attempts. */
export function chapterStats(list: Attempt[]) {
  const stats = new Map<string, { correct: number; total: number }>();
  for (const att of list)
    for (const r of att.answers) {
      const s = stats.get(r.chapter) ?? { correct: 0, total: 0 };
      s.total++;
      if (r.correct) s.correct++;
      stats.set(r.chapter, s);
    }
  return stats;
}
