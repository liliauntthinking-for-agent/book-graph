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
}

export interface GraphData {
  chapterIndex: number;
  characters: Character[];
  relations: Relation[];
}

export interface CharacterDetail {
  name: string;
  role: string;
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
