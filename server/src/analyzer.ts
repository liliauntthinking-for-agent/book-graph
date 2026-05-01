import OpenAI from 'openai';
import { AnalysisResponse, ChapterAnalysis, BookData, Character, Relation } from './types';

// 初始化 OpenAI 客户端
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'sk-test',
  baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
});

const MODEL = process.env.OPENAI_MODEL || 'gpt-3.5-turbo';

// 每批最大字符数
const MAX_BATCH_CHARS = 50000;

// 用 AI 从文件开头提取书名
export async function extractBookTitle(content: string): Promise<string> {
  // 取前 5000 字符让 AI 分析
  const previewContent = content.slice(0, 5000);

  const prompt = `请从以下小说内容开头中提取书名。

内容开头：
${previewContent}

要求：
1. 识别书名（通常出现在开头，格式如"书名：《XXX》"、标题行、或第一行短文本）
2. 如果找不到明确的书名，返回第一行短文本（如果像书名）
3. 只输出书名，不要其他解释

书名：`;

  try {
    const response = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content: '你是一个专业的小说分析助手，擅长从文本中识别书名。只输出书名，不要其他文字。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.1,
      max_tokens: 100
    });

    const title = response.choices[0]?.message?.content?.trim() || '';
    // 清理可能的引号和多余文字
    const cleanTitle = title.replace(/[《「『【】」』】]/g, '').replace(/书名[：:]/g, '').trim();

    console.log(`AI 提取书名: "${cleanTitle}"`);
    return cleanTitle || '未命名小说';
  } catch (error) {
    console.error('提取书名失败:', error);
    return '未命名小说';
  }
}

// 构建批次分析 Prompt
function buildBatchPrompt(
  chapters: { title: string; content: string; index: number }[],
  existingCharacters: Character[],
  existingRelations: Relation[]
): string {
  // 格式化已有上下文（包含别名信息）
  const ctxHeader = existingCharacters.length > 0 || existingRelations.length > 0
    ? `=== 已分析过的小说前文人物关系 ===

已有主要人物（含别名）：
${existingCharacters.map(c => `• ${c.name}（${c.role}）${c.aliases && c.aliases.length > 0 ? `，别名：${c.aliases.join('/')}` : ''}`).join('\n') || '暂无'}

已有主要关系：
${existingRelations.map(r => `• ${r.from} ↔ ${r.to}：${r.type}（强度${r.strength}，${r.summary}）`).join('\n') || '暂无'}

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
        {
          "name": "人物主要称呼（全书统一）",
          "aliases": ["别名1", "别名2", "称呼变体"],
          "role": "主角/配角/反派/龙套等",
          "description": "基于本章内容的人物简介（外貌、身份、性格、背景等已知信息，随章节动态更新）"
        }
      ],
      "relations": [
        {
          "from": "人物A主要称呼",
          "to": "人物B主要称呼",
          "type": "关系类型（如：朋友、敌人、师徒、恋人、父子等）",
          "strength": 1-5,
          "summary": "一句话描述关系"
        }
      ],
      "chapter_summary": "一句话概括本章"
    }
  ]
}

⚠️ 重要要求：

1. **人物名统一**：
   - 同一人物在不同章节可能用不同称呼（如"张三"、"三哥"、"老张"、"三爷"）
   - 必须识别这些是同一人物，使用统一的"主要称呼"作为 name
   - 将其他称呼/别名都记录在 aliases 数组中
   - 查看前文已有的人物列表，如果本章节出现的称呼可能是已有人物的别名，必须匹配到已有人物

2. **人物简介**：
   - 每次人物出现时，生成一个**完整的、独立的简介**（不是追加）
   - 简介应概括该人物截至目前的所有已知信息：外貌、身份、性格、经历等
   - **控制在150字以内**，简洁精炼
   - 格式示例："二十岁青年，身材高大。某公司创始人，性格沉稳果断，善于商业谈判..."
   - 查看前文已有的人物简介，新简介应覆盖之前的重点信息，并补充新内容

3. **关系去重**：
   - 同一关系只记录一次，不要重复
   - 关系方向不重要（A和B是朋友，只用记录一次，不需要再记录B和A是朋友）
   - 如果前文已有该关系，且关系没变化，则不重复记录

4. **输出格式**：
   - 只输出 JSON，不要其他解释文字
   - 如果某章中没有新人物或新关系，对应字段留空数组
   - chapterIndex 必须与输入中的 index 完全一致
   - **字符串内不要使用英文双引号 "，改用中文引号「」或单引号**

5. **关系强度**：
   - 1：陌生人/萍水相逢
   - 2：认识/普通关系
   - 3：朋友/同事
   - 4：密友/亲人
   - 5：至亲/生死之交`;
}

// 修复字符串内的未转义双引号
function fixUnescapedQuotes(jsonStr: string): string {
  // 尝试将字符串内部的未转义双引号替换为转义的双引号
  let result = '';
  let inString = false;
  let escapeNext = false;

  for (let i = 0; i < jsonStr.length; i++) {
    const char = jsonStr[i];
    const nextChar = jsonStr[i + 1] || '';

    if (escapeNext) {
      result += char;
      escapeNext = false;
      continue;
    }

    if (char === '\\' && inString) {
      result += char;
      escapeNext = true;
      continue;
    }

    if (char === '"') {
      if (!inString) {
        // 开始字符串
        inString = true;
        result += char;
      } else {
        // 检查后面是否是JSON结构字符（逗号、冒号、换行、结束括号、空白）
        const isStructChar = /[,:\n\r\}\]\s]/.test(nextChar) || nextChar === '';
        if (isStructChar) {
          // 正常的字符串结束
          inString = false;
          result += char;
        } else {
          // 内容内的双引号，转义为 \"
          result += '\\"';
        }
      }
      continue;
    }

    result += char;
  }

  return result;
}

// 修复截断的 JSON（尝试补全缺失的括号和数组结束符）
function repairTruncatedJson(jsonStr: string): string {
  let repaired = jsonStr.trim();

  // 先尝试修复未转义双引号
  try {
    JSON.parse(repaired);
  } catch (e) {
    // 解析失败，可能是引号问题
    const fixed = fixUnescapedQuotes(repaired);
    try {
      JSON.parse(fixed);
      console.log(`JSON 修复: 已修复字符串内的未转义双引号`);
      return fixed;
    } catch (e2) {
      // 引号修复无效，继续原有逻辑
    }
  }

  // 计算未闭合的括号数量
  let braceCount = 0;
  let bracketCount = 0;
  let inString = false;
  let escapeNext = false;

  for (let i = 0; i < repaired.length; i++) {
    const char = repaired[i];

    if (escapeNext) {
      escapeNext = false;
      continue;
    }

    if (char === '\\' && inString) {
      escapeNext = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (!inString) {
      if (char === '{') braceCount++;
      if (char === '}') braceCount--;
      if (char === '[') bracketCount++;
      if (char === ']') bracketCount--;
    }
  }

  // 如果在字符串中被截断，先关闭字符串
  if (inString) {
    repaired += '"';
  }

  // 补全缺失的括号
  while (bracketCount > 0) {
    repaired += ']';
    bracketCount--;
  }
  while (braceCount > 0) {
    repaired += '}';
    braceCount--;
  }

  console.log(`JSON 修复: 补全 ${bracketCount + braceCount} 个括号`);

  return repaired;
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
        content: '你是一个专业的小说分析助手，擅长批量提取人物和关系信息。特别注意识别人物的不同称呼/别名，确保同一人物在不同章节使用统一的主名。请严格按照要求的 JSON 格式输出。'
      },
      {
        role: 'user',
        content: prompt
      }
    ],
    temperature: 0.2
  });

  const content = response.choices[0]?.message?.content || '';

  // 如果内容太短或看起来截断了，记录日志
  if (content.length < 100) {
    console.log(`  ⚠️ AI 响应过短 (${content.length} 字符): ${content.slice(0, 100)}`);
  }

  // 解析 JSON 响应（增强容错）
  let parsed: { chapters: any[] };
  try {
    parsed = JSON.parse(content);
  } catch (e) {
    console.log(`  ⚠️ JSON 解析失败，AI 响应内容 (${content.length} 字符):`);
    console.log(content); // 打印完整响应便于查错

    // 尝试从代码块提取
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[1].trim());
        console.log(`  ✓ 从代码块提取成功`);
      } catch (e2) {
        console.log(`  ⚠️ 代码块 JSON 也解析失败，尝试修复截断...`);
        // 尝试修复截断的 JSON
        const repaired = repairTruncatedJson(jsonMatch[1].trim());
        try {
          parsed = JSON.parse(repaired);
          console.log(`  ✓ JSON 修复成功`);
        } catch (e3) {
          console.log(`  ✗ JSON 修复失败: ${e3}`);
          throw new Error('无法解析 AI 响应');
        }
      }
    } else {
      // 尝试提取 JSON 对象
      const objMatch = content.match(/\{[\s\S]*\}/);
      if (objMatch) {
        console.log(`  ⚠️ 尝试提取 JSON 对象...`);
        try {
          parsed = JSON.parse(objMatch[0]);
          console.log(`  ✓ JSON 对象提取成功`);
        } catch (e2) {
          console.log(`  ⚠️ JSON 对象解析失败，尝试修复截断...`);
          // 尝试修复截断的 JSON
          const repaired = repairTruncatedJson(objMatch[0]);
          try {
            parsed = JSON.parse(repaired);
            console.log(`  ✓ JSON 修复成功`);
          } catch (e3) {
            console.log(`  ✗ JSON 修复失败: ${e3}`);
            throw new Error('无法解析 AI 响应');
          }
        }
      } else {
        throw new Error('无法解析 AI 响应，未找到 JSON 内容');
      }
    }
  }

  if (!parsed.chapters || !Array.isArray(parsed.chapters)) {
    throw new Error('AI 响应格式不正确');
  }

  return parsed.chapters.map((ch: any) => ({
    chapterIndex: ch.chapterIndex ?? chapters.find(c => c.title === ch.chapterTitle)?.index ?? 0,
    chapterTitle: ch.chapterTitle || '',
    characters: (ch.characters || []).map((c: any) => ({
      name: c.name,
      role: c.role,
      aliases: c.aliases || [],
      description: c.description || ''
    })),
    relations: (ch.relations || []).map((r: any) => ({
      from: r.from,
      to: r.to,
      type: r.type,
      strength: r.strength,
      summary: r.summary
    })),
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

// 人物名规范化（通过别名匹配）
function normalizeCharacterName(
  name: string,
  allCharacters: Map<string, Character>
): string {
  // 直接匹配
  if (allCharacters.has(name)) {
    return name;
  }

  // 别名匹配
  for (const [mainName, char] of allCharacters.entries()) {
    if (char.aliases && char.aliases.includes(name)) {
      return mainName;
    }
  }

  // 模糊匹配（处理"XX哥"、"老X"等称呼模式）
  for (const [mainName, char] of allCharacters.entries()) {
    // 如果别名中有类似的称呼，尝试匹配
    if (char.aliases) {
      for (const alias of char.aliases) {
        // 简单的相似度检查
        if (name.includes(alias) || alias.includes(name)) {
          return mainName;
        }
      }
    }
  }

  return name; // 没找到匹配，返回原名
}

// 合并人物（处理别名 + 简介累积）
function mergeCharacter(
  existing: Character,
  newChar: Character,
  chapter: number
): Character {
  // 合并别名历史（记录首次出现的章节）
  const aliasesHistory = existing.aliasesHistory || [];
  const existingAliasNames = new Set(aliasesHistory.map(a => a.name));

  // 添加新别名（如果之前不存在）
  if (newChar.aliases) {
    for (const alias of newChar.aliases) {
      if (!existingAliasNames.has(alias)) {
        aliasesHistory.push({ name: alias, chapter });
        existingAliasNames.add(alias);
      }
    }
  }

  // 如果新人物的名字不是主名，可能是别名
  if (newChar.name !== existing.name && !existingAliasNames.has(newChar.name)) {
    aliasesHistory.push({ name: newChar.name, chapter });
  }

  // 更新角色（取更重要的一个）
  const rolePriority: Record<string, number> = {
    '主角': 5,
    '配角': 4,
    '反派': 3,
    '龙套': 2,
    '其他': 1
  };
  const existingPriority = rolePriority[existing.role] || 1;
  const newPriority = rolePriority[newChar.role] || 1;
  const role = newPriority > existingPriority ? newChar.role : existing.role;

  // 合并简介历史
  const descriptionHistory = existing.descriptionHistory || [];
  if (newChar.description && newChar.description.trim()) {
    const newDesc = newChar.description.trim();
    // 截断到500字
    const truncatedDesc = newDesc.length > 500 ? newDesc.slice(0, 500) + '...' : newDesc;
    descriptionHistory.push({ chapter, description: truncatedDesc });
  }

  // 兼容旧数据：aliases 和 description 取最终值
  const aliases = Array.from(aliasesHistory.map(a => a.name));
  const description = descriptionHistory.length > 0
    ? descriptionHistory[descriptionHistory.length - 1].description
    : existing.description || '';

  return {
    name: existing.name,
    role,
    aliases,
    description,
    weight: newChar.weight || existing.weight,
    aliasesHistory,
    descriptionHistory
  };
}

// 关系去重 key（只按人物对，不按类型）
function getRelationKey(from: string, to: string): string {
  // 按字母顺序排序，确保 A-B 和 B-A 生成相同的 key
  const sortedNames = [from, to].sort();
  return `${sortedNames[0]}-${sortedNames[1]}`;
}

// 合并关系（合并类型和强度）
function mergeRelation(existing: Relation, newRel: Relation): Relation {
  // 合并类型（用 / 分隔多个类型）
  const types = new Set<string>();
  existing.type.split('/').forEach(t => types.add(t.trim()));
  newRel.type.split('/').forEach(t => types.add(t.trim()));

  const mergedType = Array.from(types).join('/');

  // 合并强度（取最大）
  const mergedStrength = Math.max(existing.strength, newRel.strength);

  // 合并描述（如果不同则追加）
  let mergedSummary = existing.summary;
  if (newRel.summary && !mergedSummary.includes(newRel.summary.slice(0, 20))) {
    mergedSummary = `${mergedSummary}；${newRel.summary}`;
  }

  return {
    from: existing.from,
    to: existing.to,
    type: mergedType,
    strength: mergedStrength,
    summary: mergedSummary
  };
}

// 批量分析章节（动态批次 + 增量上下文）
export async function analyzeChapters(
  chapters: { title: string; content: string; index: number }[],
  onProgress?: (current: number, total: number, batchNum: number, totalBatches: number) => void,
  options?: {
    startChapter?: number; // 从哪一章开始（用于断点续传）
    existingCharacters?: Map<string, Character>; // 已有人物上下文
    existingRelations?: Relation[]; // 已有关系上下文
    onSaveBatch?: (batchResults: ChapterAnalysis[]) => Promise<void>; // 每批保存回调
  }
): Promise<ChapterAnalysis[]> {
  const results: ChapterAnalysis[] = [];
  const allCharacters = options?.existingCharacters || new Map<string, Character>();
  const allRelations = options?.existingRelations || [];
  const relationMap = new Map<string, Relation>();

  // 将 relations 数组转为 Map
  for (const rel of allRelations) {
    const key = getRelationKey(rel.from, rel.to);
    if (!relationMap.has(key)) {
      relationMap.set(key, rel);
    } else {
      const existing = relationMap.get(key)!;
      relationMap.set(key, mergeRelation(existing, rel));
    }
  }

  const errors: string[] = [];
  const startChapter = options?.startChapter || 0;

  // 过滤要分析的章节（从 startChapter 开始）
  const chaptersToAnalyze = startChapter > 0
    ? chapters.filter(c => c.index >= startChapter)
    : chapters;

  if (chaptersToAnalyze.length === 0) {
    console.log(`所有章节已分析完成，无需继续`);
    return results;
  }

  // 动态划分批次
  const batches = divideIntoBatches(chaptersToAnalyze);
  const totalBatches = batches.length;

  console.log(`共 ${chapters.length} 章，从第 ${startChapter} 章开始，需分析 ${chaptersToAnalyze.length} 章，划分为 ${totalBatches} 个批次`);

  const MAX_FAILURES = 3;
  let consecutiveFailures = 0;
  let lastFailedChapter = startChapter;

  for (let batch = 0; batch < totalBatches; batch++) {
    const batchChapters = batches[batch];
    const firstIndex = batchChapters[0].index;
    const lastIndex = batchChapters[batchChapters.length - 1].index;

    console.log(`分析批次 ${batch + 1}/${totalBatches}: 第 ${firstIndex}-${lastIndex} 章 (${batchChapters.length} 章)`);

    // 将已累积的人物和关系作为上下文传入
    const existingChars = Array.from(allCharacters.values());
    const existingRels = Array.from(relationMap.values());

    try {
      const batchResults = await analyzeBatch(batchChapters, existingChars, existingRels);

      // 合并结果
      for (const result of batchResults) {
        // 规范化人物名
        const normalizedChars = result.characters.map(char => ({
          ...char,
          name: normalizeCharacterName(char.name, allCharacters)
        }));

        // 规范化关系中的人物名
        const normalizedRels = result.relations.map(rel => ({
          ...rel,
          from: normalizeCharacterName(rel.from, allCharacters),
          to: normalizeCharacterName(rel.to, allCharacters)
        }));

        results.push({
          ...result,
          characters: normalizedChars,
          relations: normalizedRels
        });

        // 更新人物（合并别名和简介历史）
        for (const char of normalizedChars) {
          if (allCharacters.has(char.name)) {
            const existing = allCharacters.get(char.name)!;
            allCharacters.set(char.name, mergeCharacter(existing, char, result.chapterIndex));
          } else {
            // 新人物，初始化历史记录
            allCharacters.set(char.name, {
              ...char,
              aliasesHistory: (char.aliases || []).map(alias => ({ name: alias, chapter: result.chapterIndex })),
              descriptionHistory: char.description ? [{ chapter: result.chapterIndex, description: char.description }] : []
            });
          }
        }

        // 更新关系（合并同一对人物的所有关系）
        for (const rel of normalizedRels) {
          const key = getRelationKey(rel.from, rel.to);
          if (!relationMap.has(key)) {
            relationMap.set(key, rel);
          } else {
            const existing = relationMap.get(key)!;
            relationMap.set(key, mergeRelation(existing, rel));
          }
        }
      }

      // 调用保存回调（增量保存）
      if (options?.onSaveBatch) {
        await options.onSaveBatch(results.slice(-batchResults.length));
      }

      consecutiveFailures = 0;
      lastFailedChapter = lastIndex + 1;
      console.log(`  ✓ 本批提取 ${batchResults.length} 章数据，累计 ${allCharacters.size} 个人物，${relationMap.size} 个关系`);
    } catch (error) {
      consecutiveFailures++;
      lastFailedChapter = firstIndex;
      const errorMsg = error instanceof Error ? error.message : String(error);
      errors.push(`批次 ${batch + 1} 失败: ${errorMsg}`);
      console.error(`批次 ${batch + 1} 分析失败 (${consecutiveFailures}/${MAX_FAILURES}):`, error);

      if (consecutiveFailures >= MAX_FAILURES) {
        // 返回失败信息，包含已分析的章数
        throw new Error(`分析在第 ${lastFailedChapter} 章失败。已成功分析 ${results.length + startChapter} 章。原因: ${errorMsg}`);
      }
    }

    // 更新进度
    const processedCount = startChapter + results.length;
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

// 构建完整的书籍数据（包含预计算的出场信息和关系）
export function buildBookData(
  bookId: string,
  title: string,
  analyses: ChapterAnalysis[]
): BookData {
  const allCharacters = new Map<string, Character>();
  const allRelations = new Map<string, Relation>();

  // 第一遍：合并人物和关系
  for (const analysis of analyses) {
    for (const char of analysis.characters) {
      if (allCharacters.has(char.name)) {
        const existing = allCharacters.get(char.name)!;
        allCharacters.set(char.name, mergeCharacter(existing, char, analysis.chapterIndex));
      } else {
        // 新人物，初始化历史记录
        allCharacters.set(char.name, {
          ...char,
          aliasesHistory: (char.aliases || []).map(alias => ({ name: alias, chapter: analysis.chapterIndex })),
          descriptionHistory: char.description ? [{ chapter: analysis.chapterIndex, description: char.description }] : []
        });
      }
    }

    for (const rel of analysis.relations) {
      const key = getRelationKey(rel.from, rel.to);
      if (!allRelations.has(key)) {
        allRelations.set(key, rel);
      } else {
        const existing = allRelations.get(key)!;
        allRelations.set(key, mergeRelation(existing, rel));
      }
    }
  }

  // 第二遍：预计算每个人物的出场章节和关系
  console.log('预计算人物出场信息...');
  for (const [name, char] of allCharacters.entries()) {
    const appearances: { chapterIndex: number; chapterTitle: string; summary: string }[] = [];
    const relationMap = new Map<string, { to: string; type: string; strength: number; chapter: number }>();

    for (const analysis of analyses) {
      // 检查该人物是否在本章出现
      const hasChar = analysis.characters.some(c => c.name === name);
      if (hasChar) {
        appearances.push({
          chapterIndex: analysis.chapterIndex,
          chapterTitle: analysis.chapterTitle,
          summary: analysis.chapter_summary
        });
      }

      // 检查本章关系中是否涉及该人物
      for (const rel of analysis.relations) {
        if (rel.from === name || rel.to === name) {
          const otherPerson = rel.from === name ? rel.to : rel.from;

          // 不合并，保留多条关系记录
          relationMap.set(`${otherPerson}-${analysis.chapterIndex}`, {
            to: otherPerson,
            type: rel.type,
            strength: rel.strength,
            chapter: analysis.chapterIndex
          });
        }
      }
    }

    // 更新人物数据，添加预计算的信息
    allCharacters.set(name, {
      ...char,
      appearances,
      relations: Array.from(relationMap.values())
    });
  }

  console.log(`预计算完成，${allCharacters.size} 个人物`);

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

// 获取截至某章节的数据（用于时间轴控制，包含权重计算）
export function getDataUpToChapter(bookData: BookData, chapterIndex: number): {
  characters: Map<string, Character>;
  relations: Relation[];
} {
  const characters = new Map<string, Character>();
  const relations: Relation[] = [];  // 直接用数组，不合并
  const WEIGHT_MAX = 1000;
  const WEIGHT_GAIN = 10;
  const WEIGHT_DECAY = 1;

  // 从预计算数据获取人物基础信息
  const precomputedCharacters = bookData.allCharacters;

  for (let i = 0; i <= chapterIndex && i < bookData.chapters.length; i++) {
    const chapter = bookData.chapters[i];

    // 每章开始时，所有已有人物权重衰减
    for (const [name, char] of characters.entries()) {
      const newWeight = Math.max(0, (char.weight || 0) - WEIGHT_DECAY);
      characters.set(name, { ...char, weight: newWeight });
    }

    // 本章出现的人物权重增加
    for (const char of chapter.characters) {
      if (characters.has(char.name)) {
        const existing = characters.get(char.name)!;
        const newWeight = Math.min(WEIGHT_MAX, (existing.weight || 0) + WEIGHT_GAIN);
        characters.set(char.name, { ...existing, weight: newWeight });
      } else {
        // 新人物，从预计算数据获取完整信息，初始权重为 WEIGHT_GAIN
        const precomputed = precomputedCharacters.get(char.name);
        if (precomputed) {
          characters.set(char.name, { ...precomputed, weight: WEIGHT_GAIN });
        } else {
          characters.set(char.name, { ...char, weight: WEIGHT_GAIN });
        }
      }
    }

    // 累积关系（不合并，保留多条记录）
    for (const rel of chapter.relations) {
      relations.push({ ...rel, chapter: i });
    }
  }

  // 过滤权重为0的人物
  const activeCharacters = new Map<string, Character>();
  for (const [name, char] of characters.entries()) {
    if ((char.weight || 0) > 0) {
      activeCharacters.set(name, char);
    }
  }

  // 过滤关系（只保留两端人物权重都>0的关系）
  const activeRelations = relations.filter(rel =>
    activeCharacters.has(rel.from) && activeCharacters.has(rel.to)
  );

  return {
    characters: activeCharacters,
    relations: activeRelations
  };
}