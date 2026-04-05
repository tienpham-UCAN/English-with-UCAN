export interface VocabularyItem {
  id: string;
  english: string;
  ipa: string;
  vietnamese: string;
  image: string;
  audio: string;
  example: string;
}

export interface Topic {
  id: string;
  name: string;
  icon: string;
  vocabulary: VocabularyItem[];
}

export interface SpellingQuestion {
  id: number;
  word: string;
  question: string;
  answer: string; // comma separated letters
}

export type AppPhase = 'home' | 'learn' | 'practice' | 'quiz' | 'spelling' | 'result';

export interface UserProgress {
  [topicId: string]: {
    completed: boolean;
    bestScore: number;
  };
}
