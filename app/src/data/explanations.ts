// Easy explanations, loaded from the database after login.
// Source files: CFE/content/explanations/<chapterId>.md (Italian, technical terms in English).

let byChapter: Record<string, string> = {};

export const setExplanations = (rows: { chapter: string; body: string }[]) => {
  byChapter = Object.fromEntries(rows.map((r) => [r.chapter, r.body]));
};

export const explanationOf = (chapterId: string): string | undefined => byChapter[chapterId];
