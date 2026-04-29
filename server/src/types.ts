// 类型定义

export interface CharacterAppearance {
  chapterIndex: number;
  chapterTitle: string;
  summary: string;
}

export interface CharacterRelation {
  to: string;
  type: string;
  strength: number;
  chapter: number;
}

export interface Character {
  name: string;
  role: string;
  aliases?: string[];
  description?: string;  // 人物简介，随章节动态更新
  weight?: number;       // 人物权重（出现+10，不出现-1，范围0-1000）
  appearances?: CharacterAppearance[];  // 预计算的出场章节
  relations?: CharacterRelation[];      // 预计算的人物关系
}

export interface Relation {
  from: string;
  to: string;
  type: string;
  strength: number;
  summary: string;
  chapter?: number;  // 关系出现的章节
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
