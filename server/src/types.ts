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
  summary?: string;
}

// 带章节的历史记录
export interface DescriptionHistory {
  chapter: number;
  description: string;
}

export interface AliasHistory {
  name: string;
  chapter: number;  // 首次出现的章节
}

export interface Character {
  name: string;
  role: string;
  aliases?: string[];  // 所有别名（兼容旧数据）
  description?: string;  // 最终简介（兼容旧数据）
  weight?: number;       // 人物权重（出现+10，不出现-1，范围0-1000）
  appearances?: CharacterAppearance[];  // 预计算的出场章节
  relations?: CharacterRelation[];      // 预计算的人物关系
  // 新增：带章节的历史记录
  descriptionHistory?: DescriptionHistory[];  // 简介历史
  aliasesHistory?: AliasHistory[];  // 别名历史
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
