import OpenAI from 'openai';
import { AnalysisResponse, ChapterAnalysis, BookData, Character, Relation } from './types';

// 初始化 OpenAI 客户端（兼容任意 OpenAI 兼容接口）
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'sk-test',
  baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
});

const MODEL = process.env.OPENAI_MODEL || 'gpt-3.5-turbo';

// 构建分析 Prompt
function buildAnalysisPrompt(chapterTitle: string, chapterContent: string): string {
  return `请分析以下小说章节，提取人物和关系信息。

章节标题：${chapterTitle}

章节内容（前5000字）：
${chapterContent.slice(0, 5000)}

请输出以下 JSON 格式的分析结果：
{
  "characters": [
    {"name": "人物姓名", "role": "主角/配角/反派/龙套等"}
  ],
  "relations": [
    {"from": "人物A", "to": "人物B", "type": "关系类型如师徒/朋友/敌人/恋人/家人等", "strength": 1-5的数字表示关系强度, "summary": "关系描述"}
  ],
  "chapter_summary": "本章主要内容的一句话概括"
}

注意事项：
1. 只输出 JSON，不要其他解释文字
2. 人物姓名使用书中实际出现的名字
3. 关系 strength 用 1-5 表示，5 表示最紧密
4. 只提取本章中出现且有互动的人物`;
}

// 分析单个章节
export async function analyzeChapter(
  chapterTitle: string,
  chapterContent: string,
  chapterIndex: number
): Promise<ChapterAnalysis> {
  const prompt = buildAnalysisPrompt(chapterTitle, chapterContent);

  try {
    const response = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content: '你是一个专业的小说分析助手，擅长提取人物和关系信息。请严格按照要求的 JSON 格式输出。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 2000
    });

    const content = response.choices[0]?.message?.content || '';

    // 解析 JSON 响应
    let analysis: AnalysisResponse;
    try {
      // 尝试直接解析
      analysis = JSON.parse(content);
    } catch (e) {
      // 尝试从 markdown 代码块中提取
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[1].trim());
      } else {
        // 尝试找到 JSON 对象
        const objMatch = content.match(/\{[\s\S]*\}/);
        if (objMatch) {
          analysis = JSON.parse(objMatch[0]);
        } else {
          throw new Error('无法解析 AI 响应');
        }
      }
    }

    return {
      chapterIndex,
      chapterTitle,
      characters: analysis.characters || [],
      relations: analysis.relations || [],
      chapter_summary: analysis.chapter_summary || ''
    };
  } catch (error) {
    console.error(`分析章节 ${chapterTitle} 失败:`, error);

    // 返回空结果
    return {
      chapterIndex,
      chapterTitle,
      characters: [],
      relations: [],
      chapter_summary: ''
    };
  }
}

// 批量分析章节
export async function analyzeChapters(
  chapters: { title: string; content: string; index: number }[],
  onProgress?: (current: number, total: number) => void
): Promise<ChapterAnalysis[]> {
  const results: ChapterAnalysis[] = [];

  for (let i = 0; i < chapters.length; i++) {
    const chapter = chapters[i];
    console.log(`分析第 ${i + 1}/${chapters.length} 章: ${chapter.title}`);

    const analysis = await analyzeChapter(chapter.title, chapter.content, chapter.index);
    results.push(analysis);

    if (onProgress) {
      onProgress(i + 1, chapters.length);
    }

    // 添加延迟避免速率限制
    if (i < chapters.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return results;
}

// 构建完整的书籍数据
export function buildBookData(
  bookId: string,
  title: string,
  analyses: ChapterAnalysis[]
): BookData {
  // 合并所有人物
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

    // 收集人物
    for (const char of chapter.characters) {
      if (!characters.has(char.name)) {
        characters.set(char.name, char);
      }
    }

    // 收集关系（合并相同关系）
    for (const rel of chapter.relations) {
      const key = `${rel.from}-${rel.to}-${rel.type}`;
      if (relationMap.has(key)) {
        // 更新强度为最大值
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
