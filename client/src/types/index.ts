export interface Character {
  name: string;
  role: string;
  aliases?: string[];
  description?: string;  // 人物简介，随章节动态更新
  weight?: number;       // 人物权重（出现+10，不出现-1，范围0-1000）
}

export interface Relation {
  from: string;
  to: string;
  type: string;
  strength: number;
  summary: string;
  chapter?: number;  // 关系出现的章节
}

export interface ChapterInfo {
  index: number;
  title: string;
  summary: string;
}

export interface BookInfo {
  id: string;
  title: string;
  totalChapters: number;
  chapters: ChapterInfo[];
  allCharacters: Character[];
  createdAt?: string;
  characterCount?: number;
  relationCount?: number;
}

export interface GraphData {
  chapterIndex: number;
  characters: Character[];
  relations: Relation[];
}

export interface CharacterDetail {
  name: string;
  role: string;
  aliases?: string[];
  description?: string;
  appearances: {
    chapterIndex: number;
    chapterTitle: string;
    summary: string;
  }[];
  relations: {
    to: string;
    type: string;
    strength: number;
    chapter: number;
  }[];
}

export interface UploadResponse {
  success: boolean;
  bookId: string;
  title: string;
  totalChapters: number;
}
