import type { SectionId } from './syllabus';
import { chapterById } from './syllabus';

/**
 * One question in the bank. Questions come from the user's test screenshots;
 * the answer is chosen by checking the course materials.
 *
 * Source file: CFE/content/questions.json (uploaded with scripts/upload-content.mjs).
 * Example:
 * {
 *   "id": "q0001",
 *   "chapter": "planning-examination",
 *   "type": "mc",
 *   "question": "Which of the following ...?",
 *   "options": ["...", "...", "...", "..."],
 *   "answer": 2,
 *   "why": "Spiegazione in italiano con termini in inglese.",
 *   "ref": "Workbook p. 3",
 *   "uncertain": false
 * }
 * For True/False use "type": "tf", "options": ["True", "False"].
 */
export interface Question {
  id: string;
  chapter: string;
  type: 'mc' | 'tf';
  question: string;
  options: string[];
  /** Index of the correct option */
  answer: number;
  /** Italian explanation */
  why?: string;
  /** Azerbaijani explanation */
  why_az?: string;
  ref?: string;
  /** true when the materials did not clearly settle the answer */
  uncertain?: boolean;
}

/** Loaded from the database after login (only approved users can read it). */
export let QUESTIONS: Question[] = [];
export const setQuestions = (qs: Question[]) => {
  QUESTIONS = qs;
};

/** The question's explanation in the chosen language (falls back to Italian). */
export const whyOf = (q: Question, lang: 'it' | 'az') => (lang === 'az' ? q.why_az || q.why : q.why);

export const sectionOfQuestion = (q: Question): SectionId | undefined => chapterById(q.chapter)?.section;

export const questionsOfSection = (s: SectionId) => QUESTIONS.filter((q) => sectionOfQuestion(q) === s);
export const questionsOfChapter = (ch: string) => QUESTIONS.filter((q) => q.chapter === ch);
export const questionById = (id: string) => QUESTIONS.find((q) => q.id === id);

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
