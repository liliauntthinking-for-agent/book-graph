// 类型定义

export interface Character {
  name: string;
  role: string;
  aliases?: string[];
  description?: string;  // 人物简介，随章节动态更新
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
