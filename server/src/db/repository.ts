import { prisma } from './index';
import { BookData, Character, Relation, ChapterAnalysis } from '../types';
import type { PrismaClient } from '@prisma/client';
import type {
  Book,
  Character as PrismaCharacter,
  Chapter,
  ChapterRelation,
  CharacterAlias,
  CharacterDescription,
  CharacterAppearance,
  AnalysisTask,
  BookRelation,
} from '@prisma/client';

// ==================== 书籍操作 ====================

export async function createBook(data: {
  id: string;
  title: string;
  totalChapters: number;
}): Promise<Book> {
  return prisma.book.create({
    data: {
      id: data.id,
      title: data.title,
      totalChapters: data.totalChapters,
    },
  });
}

export async function getBook(bookId: string): Promise<BookData | null> {
  const book = await prisma.book.findUnique({
    where: { id: bookId },
    include: {
      chapters: {
        orderBy: { chapterIndex: 'asc' },
        include: {
          characters: { include: { character: true } },
          relations: { include: { fromChar: true, toChar: true } },
        },
      },
      characters: {
        include: {
          aliases: { orderBy: { chapter: 'asc' } },
          descriptions: { orderBy: { chapter: 'asc' } },
          appearances: { orderBy: { chapterIndex: 'asc' } },
        },
      },
      bookRelations: true,
    },
  });

  if (!book) return null;
  return toBookData(book);
}

export async function getAllBooks(): Promise<
  { id: string; title: string; totalChapters: number; createdAt: Date; characterCount: number; relationCount: number }[]
> {
  const books = await prisma.book.findMany({
    select: { id: true, title: true, totalChapters: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });

  // 获取每本书的人物和关系数量
  const booksWithStats = await Promise.all(
    books.map(async (book) => {
      const characterCount = await prisma.character.count({ where: { bookId: book.id } });
      const relationCount = await prisma.bookRelation.count({ where: { bookId: book.id } });
      return { ...book, characterCount, relationCount };
    })
  );

  return booksWithStats;
}

export async function deleteBook(bookId: string): Promise<void> {
  await prisma.book.delete({ where: { id: bookId } });
}

// ==================== 批量导入（从 analyzer 结果）====================

export async function importBookData(bookData: BookData): Promise<void> {
  await prisma.$transaction(async (tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>) => {
    // 1. 创建书籍
    await tx.book.create({
      data: {
        id: bookData.id,
        title: bookData.title,
        totalChapters: bookData.totalChapters,
        createdAt: new Date(bookData.createdAt),
        updatedAt: new Date(bookData.updatedAt),
      },
    });

    // 2. 创建人物
    const characterIdMap = new Map<string, string>();
    for (const [name, char] of bookData.allCharacters.entries()) {
      const character = await tx.character.create({
        data: {
          bookId: bookData.id,
          name,
          role: char.role,
        },
      });
      characterIdMap.set(name, character.id);

      // 别名历史
      if (char.aliasesHistory && char.aliasesHistory.length > 0) {
        await tx.characterAlias.createMany({
          data: char.aliasesHistory.map((a) => ({
            characterId: character.id,
            name: a.name,
            chapter: a.chapter,
          })),
        });
      }

      // 简介历史
      if (char.descriptionHistory && char.descriptionHistory.length > 0) {
        await tx.characterDescription.createMany({
          data: char.descriptionHistory.map((d) => ({
            characterId: character.id,
            description: d.description,
            chapter: d.chapter,
          })),
        });
      }

      // 出场记录
      if (char.appearances && char.appearances.length > 0) {
        await tx.characterAppearance.createMany({
          data: char.appearances.map((a) => ({
            characterId: character.id,
            chapterIndex: a.chapterIndex,
            chapterTitle: a.chapterTitle,
            summary: a.summary,
          })),
        });
      }
    }

    // 3. 创建章节
    for (const chapter of bookData.chapters) {
      const chapterRecord = await tx.chapter.create({
        data: {
          bookId: bookData.id,
          chapterIndex: chapter.chapterIndex,
          chapterTitle: chapter.chapterTitle,
          chapterSummary: chapter.chapter_summary,
        },
      });

      // 章节人物关联（去重）
      const uniqueCharacters = [...new Set(chapter.characters.map(c => c.name))];
      for (const charName of uniqueCharacters) {
        const charId = characterIdMap.get(charName);
        if (charId) {
          await tx.chapterCharacter.create({
            data: {
              chapterId: chapterRecord.id,
              characterId: charId,
            },
          });
        }
      }

      // 章节关系（去重：同一对人物只保留最强的关系）
      const uniqueRelations = new Map<string, typeof chapter.relations[0]>();
      for (const rel of chapter.relations) {
        const key = `${rel.from}-${rel.to}`;
        const existing = uniqueRelations.get(key);
        if (!existing || rel.strength > existing.strength) {
          uniqueRelations.set(key, rel);
        }
      }

      for (const rel of uniqueRelations.values()) {
        const fromId = characterIdMap.get(rel.from);
        const toId = characterIdMap.get(rel.to);
        if (fromId && toId) {
          await tx.chapterRelation.create({
            data: {
              chapterId: chapterRecord.id,
              fromId,
              toId,
              type: rel.type,
              strength: rel.strength || 1,
              summary: rel.summary || '',
              chapterNum: chapter.chapterIndex,
            },
          });
        }
      }
    }

    // 4. 创建全局关系（合并后）
    for (const [name, char] of bookData.allCharacters.entries()) {
      if (char.relations && char.relations.length > 0) {
        for (const rel of char.relations) {
          await tx.bookRelation.upsert({
            where: {
              bookId_from_to: {
                bookId: bookData.id,
                from: name,
                to: rel.to,
              },
            },
            create: {
              bookId: bookData.id,
              from: name,
              to: rel.to,
              type: rel.type,
              strength: rel.strength || 1,
              summary: (rel.summary as string) || '',
            },
            update: {
              type: rel.type,
              strength: rel.strength || 1,
              summary: (rel.summary as string) || '',
            },
          });
        }
      }
    }
  });
}

// ==================== 图谱查询（核心：权重计算）====================

export async function getGraphUpToChapter(
  bookId: string,
  chapterIndex: number
): Promise<{
  characters: Map<string, Character>;
  relations: Relation[];
}> {
  // 获取书籍和所有人物
  const book = await prisma.book.findUnique({
    where: { id: bookId },
    include: {
      characters: {
        include: {
          aliases: true,
          descriptions: { orderBy: { chapter: 'asc' } },
          appearances: { where: { chapterIndex: { lte: chapterIndex } } },
        },
      },
    },
  });

  if (!book) {
    return { characters: new Map(), relations: [] };
  }

  // 获取章节人物关联
  const chapterChars = await prisma.chapterCharacter.findMany({
    where: {
      chapter: { bookId, chapterIndex: { lte: chapterIndex } },
    },
    include: { character: true, chapter: true },
  });

  // 获取章节关系
  const chapterRelations = await prisma.chapterRelation.findMany({
    where: {
      chapterNum: { lte: chapterIndex },
      chapterRel: { bookId },
    },
    include: { fromChar: true, toChar: true },
  });

  // 类型断言，因为 include 后的类型需要显式声明
  type ChapterRelationWithChars = {
    id: string;
    chapterId: string;
    fromId: string;
    toId: string;
    type: string;
    strength: number;
    summary: string;
    chapterNum: number;
    fromChar: { id: string; name: string };
    toChar: { id: string; name: string };
  };

  // 权重计算
  const WEIGHT_MAX = 1000;
  const WEIGHT_GAIN = 10;
  const WEIGHT_DECAY = 1;

  const characterWeights = new Map<string, number>();
  const characterMap = new Map<string, { id: string; name: string }>();

  // 建立人物 ID -> 信息映射
  for (const char of book.characters) {
    characterMap.set(char.id, { id: char.id, name: char.name });
  }

  // 按章节顺序处理权重
  for (let i = 0; i <= chapterIndex; i++) {
    // 权重衰减
    for (const [id, weight] of characterWeights.entries()) {
      characterWeights.set(id, Math.max(0, weight - WEIGHT_DECAY));
    }

    // 本章出现的人物权重增加
    const charsInChapter = chapterChars.filter(
      (cc) => cc.chapter.chapterIndex === i
    );
    for (const cc of charsInChapter) {
      const currentWeight = characterWeights.get(cc.characterId) || 0;
      characterWeights.set(
        cc.characterId,
        Math.min(WEIGHT_MAX, currentWeight + WEIGHT_GAIN)
      );
    }
  }

  // 过滤活跃人物（权重 > 0）
  const activeCharacterIds = new Set(
    Array.from(characterWeights.entries())
      .filter(([, weight]) => weight > 0)
      .map(([id]) => id)
  );

  // 构建人物 Map
  const characters = new Map<string, Character>();
  for (const char of book.characters) {
    if (!activeCharacterIds.has(char.id)) continue;

    const weight = characterWeights.get(char.id) || 0;
    characters.set(char.name, {
      name: char.name,
      role: char.role,
      weight,
      aliases: char.aliases.map((a) => a.name),
      description:
        char.descriptions.length > 0
          ? char.descriptions[char.descriptions.length - 1].description
          : undefined,
      appearances: char.appearances.map((a) => ({
        chapterIndex: a.chapterIndex,
        chapterTitle: a.chapterTitle,
        summary: a.summary,
      })),
      descriptionHistory: char.descriptions.map((d) => ({
        chapter: d.chapter,
        description: d.description,
      })),
      aliasesHistory: char.aliases.map((a) => ({
        name: a.name,
        chapter: a.chapter,
      })),
    });
  }

  // 过滤关系
  const relations: Relation[] = (chapterRelations as ChapterRelationWithChars[])
    .filter(
      (cr) =>
        activeCharacterIds.has(cr.fromId) && activeCharacterIds.has(cr.toId)
    )
    .map((cr) => ({
      from: cr.fromChar.name,
      to: cr.toChar.name,
      type: cr.type,
      strength: cr.strength,
      summary: cr.summary || '',
      chapter: cr.chapterNum,
    }));

  return { characters, relations };
}

// ==================== 人物详情查询 ====================

export async function getCharacterDetail(
  bookId: string,
  name: string,
  chapterIndex: number
) {
  const character = await prisma.character.findFirst({
    where: { bookId, name },
    include: {
      aliases: { orderBy: { chapter: 'asc' } },
      descriptions: {
        where: { chapter: { lte: chapterIndex } },
        orderBy: { chapter: 'asc' },
      },
      appearances: {
        where: { chapterIndex: { lte: chapterIndex } },
        orderBy: { chapterIndex: 'asc' },
      },
    },
  });

  if (!character) return null;

  // 获取关系
  const relations = await prisma.chapterRelation.findMany({
    where: {
      OR: [{ fromId: character.id }, { toId: character.id }],
      chapterNum: { lte: chapterIndex },
    },
    include: { fromChar: true, toChar: true },
  });

  // 类型断言
  type RelationWithChars = {
    id: string;
    fromId: string;
    toId: string;
    type: string;
    strength: number;
    summary: string;
    chapterNum: number;
    fromChar: { id: string; name: string };
    toChar: { id: string; name: string };
  };
  const typedRelations = relations as RelationWithChars[];

  // 合并关系（取最优）
  const bestRelationsMap = new Map<
    string,
    { to: string; type: string; strength: number; chapter: number }
  >();
  for (const rel of typedRelations) {
    const otherName =
      rel.fromId === character.id ? rel.toChar.name : rel.fromChar.name;
    const existing = bestRelationsMap.get(otherName);
    if (
      !existing ||
      rel.strength > existing.strength ||
      (rel.strength === existing.strength && rel.chapterNum > existing.chapter)
    ) {
      bestRelationsMap.set(otherName, {
        to: otherName,
        type: rel.type,
        strength: rel.strength,
        chapter: rel.chapterNum,
      });
    }
  }

  return {
    name: character.name,
    role: character.role,
    aliases: character.aliases
      .filter((a) => a.chapter <= chapterIndex)
      .map((a) => a.name),
    description:
      character.descriptions.length > 0
        ? character.descriptions[character.descriptions.length - 1].description
        : '',
    appearances: character.appearances,
    relations: Array.from(bestRelationsMap.values()),
  };
}

// ==================== 分析任务 ====================

export async function createAnalysisTask(data: {
  bookId: string;
  title: string;
}): Promise<AnalysisTask> {
  return prisma.analysisTask.create({
    data: {
      bookId: data.bookId,
      title: data.title,
      status: 'pending',
      message: '等待分析...',
      totalChapters: 0,
      analyzedChapters: 0,
    },
  });
}

export async function getAnalysisTask(bookId: string): Promise<AnalysisTask | null> {
  return prisma.analysisTask.findUnique({ where: { bookId } });
}

export async function getActiveAnalysisTasks(): Promise<AnalysisTask[]> {
  return prisma.analysisTask.findMany({
    where: { status: { not: 'completed' } },
    orderBy: { createdAt: 'desc' },
  });
}

export async function updateAnalysisTask(
  bookId: string,
  data: Partial<AnalysisTask>
): Promise<void> {
  await prisma.analysisTask.update({ where: { bookId }, data });
}

export async function deleteAnalysisTask(bookId: string): Promise<void> {
  // 使用 deleteMany 避免任务不存在时报错
  await prisma.analysisTask.deleteMany({ where: { bookId } });
}

// ==================== 增量保存（用于断点续传）====================

// 保存单个章节分析结果
export async function saveChapterAnalysis(
  bookId: string,
  chapter: ChapterAnalysis,
  characterIdMap: Map<string, string>
): Promise<void> {
  // 检查章节是否已存在
  const existingChapter = await prisma.chapter.findUnique({
    where: { bookId_chapterIndex: { bookId, chapterIndex: chapter.chapterIndex } },
  });

  if (existingChapter) {
    // 章节已存在，跳过
    return;
  }

  // 创建章节
  const chapterRecord = await prisma.chapter.create({
    data: {
      bookId,
      chapterIndex: chapter.chapterIndex,
      chapterTitle: chapter.chapterTitle,
      chapterSummary: chapter.chapter_summary,
    },
  });

  // 章节人物关联
  const uniqueCharacters = [...new Set(chapter.characters.map(c => c.name))];
  for (const charName of uniqueCharacters) {
    const charId = characterIdMap.get(charName);
    if (charId) {
      await prisma.chapterCharacter.create({
        data: {
          chapterId: chapterRecord.id,
          characterId: charId,
        },
      });
    }
  }

  // 章节关系
  const uniqueRelations = new Map<string, typeof chapter.relations[0]>();
  for (const rel of chapter.relations) {
    const key = `${rel.from}-${rel.to}`;
    const existing = uniqueRelations.get(key);
    if (!existing || rel.strength > existing.strength) {
      uniqueRelations.set(key, rel);
    }
  }

  for (const rel of uniqueRelations.values()) {
    const fromId = characterIdMap.get(rel.from);
    const toId = characterIdMap.get(rel.to);
    if (fromId && toId) {
      await prisma.chapterRelation.create({
        data: {
          chapterId: chapterRecord.id,
          fromId,
          toId,
          type: rel.type,
          strength: rel.strength || 1,
          summary: rel.summary || '',
          chapterNum: chapter.chapterIndex,
        },
      });
    }
  }
}

// 创建或更新人物（增量）
export async function upsertCharacter(
  bookId: string,
  name: string,
  role: string,
  aliases: string[],
  description: string,
  chapterIndex: number,
  chapterTitle: string,
  chapterSummary: string
): Promise<string> {
  const existing = await prisma.character.findUnique({
    where: { bookId_name: { bookId, name } },
    include: { aliases: true, descriptions: true, appearances: true },
  });

  if (existing) {
    // 更新现有人物
    // 添加新别名
    for (const alias of aliases) {
      if (!existing.aliases.some(a => a.name === alias)) {
        await prisma.characterAlias.create({
          data: {
            characterId: existing.id,
            name: alias,
            chapter: chapterIndex,
          },
        });
      }
    }

    // 添加新简介
    if (description && description.trim()) {
      const truncatedDesc = description.length > 500 ? description.slice(0, 500) + '...' : description;
      await prisma.characterDescription.create({
        data: {
          characterId: existing.id,
          description: truncatedDesc,
          chapter: chapterIndex,
        },
      });
    }

    // 更新角色（取更重要的）
    const rolePriority: Record<string, number> = {
      '主角': 5, '配角': 4, '反派': 3, '龙套': 2, '其他': 1
    };
    const existingPriority = rolePriority[existing.role] || 1;
    const newPriority = rolePriority[role] || 1;
    if (newPriority > existingPriority) {
      await prisma.character.update({
        where: { id: existing.id },
        data: { role },
      });
    }

    // 添加出场记录（如果该章节还没有记录）
    if (!existing.appearances.some(a => a.chapterIndex === chapterIndex)) {
      await prisma.characterAppearance.create({
        data: {
          characterId: existing.id,
          chapterIndex,
          chapterTitle,
          summary: chapterSummary,
        },
      });
    }

    return existing.id;
  } else {
    // 创建新人物
    const character = await prisma.character.create({
      data: {
        bookId,
        name,
        role,
      },
    });

    // 添加别名
    for (const alias of aliases) {
      await prisma.characterAlias.create({
        data: {
          characterId: character.id,
          name: alias,
          chapter: chapterIndex,
        },
      });
    }

    // 添加简介
    if (description && description.trim()) {
      const truncatedDesc = description.length > 500 ? description.slice(0, 500) + '...' : description;
      await prisma.characterDescription.create({
        data: {
          characterId: character.id,
          description: truncatedDesc,
          chapter: chapterIndex,
        },
      });
    }

    // 添加出场记录
    await prisma.characterAppearance.create({
      data: {
        characterId: character.id,
        chapterIndex,
        chapterTitle,
        summary: chapterSummary,
      },
    });

    return character.id;
  }
}

// 获取已分析的章节数
export async function getAnalyzedChaptersCount(bookId: string): Promise<number> {
  return prisma.chapter.count({ where: { bookId } });
}

// 获取部分分析的上下文（人物和关系）
export async function getPartialAnalysisContext(bookId: string): Promise<{
  characters: Map<string, Character>;
  relations: Relation[];
  characterIdMap: Map<string, string>;
}> {
  const book = await prisma.book.findUnique({
    where: { id: bookId },
    include: {
      characters: {
        include: {
          aliases: { orderBy: { chapter: 'asc' } },
          descriptions: { orderBy: { chapter: 'asc' } },
        },
      },
      chapters: {
        orderBy: { chapterIndex: 'asc' },
        include: {
          relations: { include: { fromChar: true, toChar: true } },
        },
      },
    },
  });

  if (!book) {
    return { characters: new Map(), relations: [], characterIdMap: new Map() };
  }

  const characters = new Map<string, Character>();
  const characterIdMap = new Map<string, string>();
  const relations: Relation[] = [];

  // 构建人物 Map
  for (const char of book.characters) {
    characterIdMap.set(char.name, char.id);
    characters.set(char.name, {
      name: char.name,
      role: char.role,
      aliases: char.aliases.map(a => a.name),
      description: char.descriptions.length > 0
        ? char.descriptions[char.descriptions.length - 1].description
        : undefined,
      aliasesHistory: char.aliases.map(a => ({ name: a.name, chapter: a.chapter })),
      descriptionHistory: char.descriptions.map(d => ({ chapter: d.chapter, description: d.description })),
    });
  }

  // 构建关系列表
  type RelationWithChars = {
    id: string;
    fromId: string;
    toId: string;
    type: string;
    strength: number;
    summary: string;
    chapterNum: number;
    fromChar: { id: string; name: string };
    toChar: { id: string; name: string };
  };

  for (const chapter of book.chapters) {
    for (const rel of chapter.relations as RelationWithChars[]) {
      relations.push({
        from: rel.fromChar.name,
        to: rel.toChar.name,
        type: rel.type,
        strength: rel.strength,
        summary: rel.summary,
        chapter: rel.chapterNum,
      });
    }
  }

  return { characters, relations, characterIdMap };
}

// 更新全局关系（增量）
export async function updateBookRelations(
  bookId: string,
  from: string,
  to: string,
  type: string,
  strength: number,
  summary: string
): Promise<void> {
  await prisma.bookRelation.upsert({
    where: {
      bookId_from_to: { bookId, from, to },
    },
    create: {
      bookId,
      from,
      to,
      type,
      strength,
      summary,
    },
    update: {
      type,
      strength: Math.max(strength, (await prisma.bookRelation.findUnique({
        where: { bookId_from_to: { bookId, from, to } }
      }))?.strength || 0),
      summary,
    },
  });
}

// ==================== 辅助函数 ====================

function toBookData(book: any): BookData {
  const allCharacters = new Map<string, Character>();

  for (const char of book.characters) {
    allCharacters.set(char.name, {
      name: char.name,
      role: char.role,
      aliases: char.aliases.map((a: CharacterAlias) => a.name),
      description:
        char.descriptions.length > 0
          ? char.descriptions[char.descriptions.length - 1].description
          : undefined,
      aliasesHistory: char.aliases.map((a: CharacterAlias) => ({
        name: a.name,
        chapter: a.chapter,
      })),
      descriptionHistory: char.descriptions.map(
        (d: CharacterDescription) => ({
          chapter: d.chapter,
          description: d.description,
        })
      ),
      appearances: char.appearances.map((a: CharacterAppearance) => ({
        chapterIndex: a.chapterIndex,
        chapterTitle: a.chapterTitle,
        summary: a.summary,
      })),
    });
  }

  const chapters: ChapterAnalysis[] = book.chapters.map((ch: any) => ({
    chapterIndex: ch.chapterIndex,
    chapterTitle: ch.chapterTitle,
    characters: ch.characters.map((cc: any) => ({
      name: cc.character.name,
      role: cc.character.role,
    })),
    relations: ch.relations.map((cr: any) => ({
      from: cr.fromChar.name,
      to: cr.toChar.name,
      type: cr.type,
      strength: cr.strength,
      summary: cr.summary,
    })),
    chapter_summary: ch.chapterSummary,
  }));

  return {
    id: book.id,
    title: book.title,
    totalChapters: book.totalChapters,
    chapters,
    allCharacters,
    createdAt: book.createdAt.toISOString(),
    updatedAt: book.updatedAt.toISOString(),
  };
}