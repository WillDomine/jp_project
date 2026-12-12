export type ScriptType = "hiragana" | "katakana" | "all";
export type KanaCategory = "main" | "dakuten" | "combination";
export type PracticeType = "reading" | "writing";
export type QuizMode = "reading" | "writing";

export interface KanaEntry {
  id: string;
  romaji: string;
  hiragana: string;
  katakana: string;
  category: KanaCategory;
}

export type KanaScript = "hiragana" | "katakana";

export interface KanaSound {
  id: string;
  romaji: string;
  hiragana: string;
  katakana: string;
  script: KanaScript;
  finalImage: string;
  strokeImages: string[];
}

export interface QuizQuestion extends KanaSound {
  mode: QuizMode;
}

export interface QuizResultItem extends QuizQuestion {
  correct: boolean;
  userAnswer?: string;
}
