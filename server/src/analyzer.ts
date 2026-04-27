import OpenAI from 'openai';
import { AnalysisResponse, ChapterAnalysis, BookData, Character, Relation } from './types';

// 初始化 OpenAI 客户端
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'sk-test',
  baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
});

const MODEL = process.env.OPENAI_MODEL || 'gpt-3.5-turbo';

// 每批最大字符数（约 50000 字符 ≈ 75000-100000 tokens）
const MAX_BATCH_CHARS = 50000;

// 构建批次分析 Prompt
function buildBatchPrompt(
  chapters: { title: string; content: string; index: number }[],
  existingCharacters: Character[],
  existingRelations: Relation[]
): string {
  // 格式化已有上下文
  const ctxHeader = existingCharacters.length > 0 || existingRelations.length > 0
    ? `=== 已分析过的小说前文人物关系 ===

已有主要人物：
${existingCharacters.map(c => `• ${c.name}（${c.role}）`).join('\n') || '暂无'}

已有主要关系：
${existingRelations.map(r => `• ${r.from} --[${r.type}, 强度${r.strength}]--> ${r.to}（${r.summary}）`).join('\n') || '暂无'}

=== 以上是前文已知信息，以下是要分析的新章节 ===

`
    : '';

  // 不截取，使用完整章节内容
  const chapterTexts = chapters.map(c =>
    `--- 第${c.index}章：${c.title} ---\n${c.content}`
  ).join('\n\n');

  return `${ctxHeader}请分析以下 ${chapters.length} 章小说内容，提取人物和关系信息。

章节内容：

${chapterTexts}

请输出以下 JSON 格式的分析结果：
{
  "chapters": [
    {
      "chapterIndex": 章节索引,
      "chapterTitle": "章节标题",
      "characters": [
        {"name": "人物姓名", "role": "主角/配角/反派/龙套等"}
      ],
      "relations": [
        {"from": "人物A", "to": "人物B", "type": "关系类型", "strength": 1-5, "summary": "关系描述"}
      ],
      "chapter_summary": "一句话概括"
    }
  ]
}

要求：
1. 只输出 JSON，不要其他解释文字
2. 如果某章中没有新人物或新关系，对应字段留空数组
3. 同一人物在不同章节出现时，保持名字一致
4. 如果前文已有人物在本批次中再次出现，也要在本批结果中列出（保持关系连续性）
5. 关系 strength 用 1-5 表示，5 最紧密
6. chapterIndex 必须与输入中的 index 完全一致`;
}

// 分析一批章节
async function analyzeBatch(
  chapters: { title: string; content: string; index: number }[],
  existingCharacters: Character[],
  existingRelations: Relation[]
): Promise<ChapterAnalysis[]> {
  const prompt = buildBatchPrompt(chapters, existingCharacters, existingRelations);

  // 计算实际 token 估算（用于日志）
  const totalChars = chapters.reduce((sum, c) => sum + c.content.length, 0);
  console.log(`  → 批次内容: ${chapters.length} 章, ${totalChars} 字符, 约 ${Math.round(totalChars * 1.5)} tokens`);

  const response = await openai.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: 'system',
        content: '你是一个专业的小说分析助手，擅长批量提取人物和关系信息。请严格按照要求的 JSON 格式输出。'
      },
      {
        role: 'user',
        content: prompt
      }
    ],
    temperature: 0.3,
    max_tokens: 8000
  });

  const content = response.choices[0]?.message?.content || '';

  // 解析 JSON 响应
  let parsed: { chapters: any[] };
  try {
    parsed = JSON.parse(content);
  } catch (e) {
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      parsed = JSON.parse(jsonMatch[1].trim());
    } else {
      const objMatch = content.match(/\{[\s\S]*\}/);
      if (objMatch) {
        parsed = JSON.parse(objMatch[0]);
      } else {
        throw new Error('无法解析 AI 响应');
      }
    }
  }

  if (!parsed.chapters || !Array.isArray(parsed.chapters)) {
    throw new Error('AI 响应格式不正确');
  }

  return parsed.chapters.map((ch: any) => ({
    chapterIndex: ch.chapterIndex ?? chapters.find(c => c.title === ch.chapterTitle)?.index ?? 0,
    chapterTitle: ch.chapterTitle || '',
    characters: ch.characters || [],
    relations: ch.relations || [],
    chapter_summary: ch.chapter_summary || ''
  }));
}

// 动态划分批次（累计字符数达到上限时停止）
function divideIntoBatches(
  chapters: { title: string; content: string; index: number }[]
): { title: string; content: string; index: number }[][] {
  const batches: { title: string; content: string; index: number }[][] = [];
  let currentBatch: { title: string; content: string; index: number }[] = [];
  let currentChars = 0;

  for (const chapter of chapters) {
    const chapterChars = chapter.content.length;

    // 如果单章就超过上限，单独成批（避免卡住）
    if (chapterChars > MAX_BATCH_CHARS) {
      // 先把当前批次提交
      if (currentBatch.length > 0) {
        batches.push(currentBatch);
        currentBatch = [];
        currentChars = 0;
      }
      // 这章单独成批
      batches.push([chapter]);
      console.log(`  ⚠️ 第 ${chapter.index} 章内容过长 (${chapterChars} 字符)，单独成批`);
      continue;
    }

    // 如果加入这章会超限，先提交当前批次，再开始新批次
    if (currentChars + chapterChars > MAX_BATCH_CHARS && currentBatch.length > 0) {
      batches.push(currentBatch);
      currentBatch = [];
      currentChars = 0;
    }

    // 加入当前批次
    currentBatch.push(chapter);
    currentChars += chapterChars;
  }

  // 提交最后一个批次
  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }

  return batches;
}

// 批量分析章节（动态批次 + 增量上下文）
export async function analyzeChapters(
  chapters: { title: string; content: string; index: number }[],
  onProgress?: (current: number, total: number, batchNum: number, totalBatches: number) => void
): Promise<ChapterAnalysis[]> {
  const results: ChapterAnalysis[] = [];
  const allCharacters = new Map<string, Character>();
  const allRelations = new Map<string, Relation>();
  const errors: string[] = [];

  // 动态划分批次
  const batches = divideIntoBatches(chapters);
  const totalBatches = batches.length;

  console.log(`共 ${chapters.length} 章，划分为 ${totalBatches} 个批次`);

  const MAX_FAILURES = 3;
  let consecutiveFailures = 0;

  for (let batch = 0; batch < totalBatches; batch++) {
    const batchChapters = batches[batch];
    const firstIndex = batchChapters[0].index;
    const lastIndex = batchChapters[batchChapters.length - 1].index;

    console.log(`分析批次 ${batch + 1}/${totalBatches}: 第 ${firstIndex}-${lastIndex} 章 (${batchChapters.length} 章)`);

    // 将已累积的人物和关系作为上下文传入
    const existingChars = Array.from(allCharacters.values());
    const existingRels = Array.from(allRelations.values());

    try {
      const batchResults = await analyzeBatch(batchChapters, existingChars, existingRels);

      // 合并结果
      for (const result of batchResults) {
        results.push(result);

        // 更新人物
        for (const char of result.characters) {
          if (!allCharacters.has(char.name)) {
            allCharacters.set(char.name, char);
          }
        }

        // 更新关系
        for (const rel of result.relations) {
          const key = `${rel.from}-${rel.to}-${rel.type}`;
          if (!allRelations.has(key)) {
            allRelations.set(key, rel);
          }
        }
      }

      consecutiveFailures = 0;
      console.log(`  ✓ 本批提取 ${batchResults.length} 章数据，累计 ${allCharacters.size} 个人物，${allRelations.size} 个关系`);
    } catch (error) {
      consecutiveFailures++;
      const errorMsg = error instanceof Error ? error.message : String(error);
      errors.push(`批次 ${batch + 1} 失败: ${errorMsg}`);
      console.error(`批次 ${batch + 1} 分析失败 (${consecutiveFailures}/${MAX_FAILURES}):`, error);

      if (consecutiveFailures >= MAX_FAILURES) {
        throw new Error(`分析连续失败 ${MAX_FAILURES} 次，已停止。最后错误: ${errorMsg}`);
      }
    }

    // 更新进度
    const processedCount = results.length;
    if (onProgress) {
      onProgress(processedCount, chapters.length, batch + 1, totalBatches);
    }

    // 批次间延迟，避免速率限制
    if (batch < totalBatches - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  if (errors.length > 0) {
    console.log(`分析完成，但有 ${errors.length} 个批次失败:`, errors);
  }

  return results;
}

// 构建完整的书籍数据
export function buildBookData(
  bookId: string,
  title: string,
  analyses: ChapterAnalysis[]
): BookData {
  const allCharacters = new Map<string, Character>();

  for (const analysis of analyses) {
    for (const char of analysis.characters) {
      if (!allCharacters.has(char.name)) {
        allCharacters.set(char.name, char);
      }
    }
  }

  return {
    id: bookId,
    title,
    totalChapters: analyses.length,
    chapters: analyses,
    allCharacters,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

// 获取截至某章节的数据（用于时间轴控制）
export function getDataUpToChapter(bookData: BookData, chapterIndex: number): {
  characters: Map<string, Character>;
  relations: Relation[];
} {
  const characters = new Map<string, Character>();
  const relationMap = new Map<string, Relation>();

  for (let i = 0; i <= chapterIndex && i < bookData.chapters.length; i++) {
    const chapter = bookData.chapters[i];

    for (const char of chapter.characters) {
      if (!characters.has(char.name)) {
        characters.set(char.name, char);
      }
    }

    for (const rel of chapter.relations) {
      const key = `${rel.from}-${rel.to}-${rel.type}`;
      if (relationMap.has(key)) {
        const existing = relationMap.get(key)!;
        existing.strength = Math.max(existing.strength, rel.strength);
      } else {
        relationMap.set(key, { ...rel });
      }
    }
  }

  return {
    characters,
    relations: Array.from(relationMap.values())
  };
}