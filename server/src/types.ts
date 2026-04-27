// 类型定义

export interface Character {
  name: string;
  role: string;
  aliases?: string[];
}

export interface Relation {
  from: string;
  to: string;
  type: string;
  strength: number;
  summary: string;
}

export interface ChapterAnalysis {
  chapterIndex: number;
  chapterTitle: string;
  characters: Character[];
  relations: Relation[];
  chapter_summary: string;
}

export interface BookData {
  id: string;
  title: string;
  totalChapters: number;
  chapters: ChapterAnalysis[];
  allCharacters: Map<string, Character>;
  createdAt: string;
  updatedAt: string;
}

export interface AnalysisResponse {
  characters: Character[];
  relations: Relation[];
  chapter_summary: string;
}
