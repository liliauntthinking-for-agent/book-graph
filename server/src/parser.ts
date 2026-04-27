import * as fs from 'fs';
import * as path from 'path';
import { parseString } from 'xml2js';
import * as jschardet from 'jschardet';
import * as iconv from 'iconv-lite';

export interface Chapter {
  title: string;
  content: string;
  index: number;
}

// TXT 目录解析规则（参考 legado）
const TXT_TOC_RULES: { name: string; pattern: RegExp; enabled: boolean }[] = [
  // 标准目录规则
  {
    name: '目录',
    pattern: /^[ 　\t]{0,4}(?:序章|楔子|正文(?!完|结)|终章|后记|尾声|番外|第\s{0,4}[\d〇零一二两三四五六七八九十百千万壹贰叁肆伍陆柒捌玖拾佰仟]+?\s{0,4}(?:章|节(?!课)|卷|集(?![合和])|部(?![分赛游])|篇(?!张))).{0,30}$/gm,
    enabled: true
  },
  // 目录(去空白)
  {
    name: '目录(去空白)',
    pattern: /(?<=[　\s])(?:序章|楔子|正文(?!完|结)|终章|后记|尾声|番外|第\s{0,4}[\d〇零一二两三四五六七八九十百千万壹贰叁肆伍陆柒捌玖拾佰仟]+?\s{0,4}(?:章|节(?!课)|卷|集(?![合和]))).{0,30}$/gm,
    enabled: true
  },
  // 数字 分隔符 标题名称
  {
    name: '数字 分隔符 标题',
    pattern: /^[ 　\t]{0,4}\d{1,5}[:：,.， 、_—\-].{1,30}$/gm,
    enabled: true
  },
  // 大写数字 分隔符 标题名称
  {
    name: '大写数字 分隔符 标题',
    pattern: /^[ 　\t]{0,4}(?:序章|楔子|正文(?!完|结)|终章|后记|尾声|番外|[零一二两三四五六七八九十百千万壹贰叁肆伍陆柒捌玖拾佰仟]{1,8}章?)[ 、_—\-].{1,30}$/gm,
    enabled: true
  },
  // 正文 标题/序号
  {
    name: '正文 标题',
    pattern: /^[ 　\t]{0,4}正文[ 　]{1,4}.{0,20}$/gm,
    enabled: true
  },
  // Chapter/Section/Part
  {
    name: 'Chapter',
    pattern: /^[ 　\t]{0,4}(?:[Cc]hapter|[Ss]ection|[Pp]art|ＰＡＲＴ|[Nn][oO][.、]|[Ee]pisode|(?:内容|文章)?简介|文案|前言|序章|楔子|正文(?!完|结)|终章|后记|尾声|番外)\s{0,4}\d{1,4}.{0,30}$/gm,
    enabled: true
  },
  // 特殊符号 序号 标题
  {
    name: '特殊符号 序号',
    pattern: /(?<=[\s　])[【〔〖「『〈［\[](?:第|[Cc]hapter)[\d零一二两三四五六七八九十百千万壹贰叁肆伍陆柒捌玖拾佰仟]{1,10}[章节].{0,20}$/gm,
    enabled: true
  },
  // 特殊符号 标题(单个)
  {
    name: '特殊符号 标题',
    pattern: /(?<=[\s　]{0,4})(?:[☆★✦✧].{1,30}|(?:内容|文章)?简介|文案|前言|序章|楔子|正文(?!完|结)|终章|后记|尾声|番外)[ 　]{0,4}$/gm,
    enabled: true
  },
  // 章/卷 序号 标题
  {
    name: '章/卷 序号',
    pattern: /^[ \t　]{0,4}(?:(?:内容|文章)?简介|文案|前言|序章|楔子|正文(?!完|结)|终章|后记|尾声|番外|[卷章][\d零一二两三四五六七八九十百千万壹贰叁肆伍陆柒捌玖拾佰仟]{1,8})[ 　]{0,4}.{0,30}$/gm,
    enabled: true
  },
  // 书名 括号 序号
  {
    name: '书名 括号 序号',
    pattern: /^[一-龥]{1,20}[ 　\t]{0,4}[(（][\d〇零一二两三四五六七八九十百千万壹贰叁肆伍陆柒捌玖拾佰仟]{1,8}[))][ 　\t]{0,4}$/gm,
    enabled: true
  },
  // 书名 序号
  {
    name: '书名 序号',
    pattern: /^[一-龥]{1,20}[ 　\t]{0,4}[\d〇零一二两三四五六七八九十百千万壹贰叁肆伍陆柒捌玖拾佰仟]{1,8}[ 　\t]{0,4}$/gm,
    enabled: true
  },
  // 分节阅读
  {
    name: '分节阅读',
    pattern: /(?<=[ 　\t]{0,4})(?:.{0,15}分[页节章段]阅读[-_ ]|第\s{0,4}[\d零一二两三四五六七八九十百千万]{1,6}\s{0,4}[页节]).{0,30}$/gm,
    enabled: true
  },
  // 纯数字标题
  {
    name: '纯数字',
    pattern: /(?<=[　\s])\d+\.?[ 　\t]{0,4}$/gm,
    enabled: false
  },
  // 大写数字纯标题
  {
    name: '大写数字纯标题',
    pattern: /(?<=[　\s])[零一二两三四五六七八九十百千万壹贰叁肆伍陆柒捌玖拾佰仟]{1,12}[ 　\t]{0,4}$/gm,
    enabled: false
  },
  // 顶格标题
  {
    name: '顶格标题',
    pattern: /^\S.{1,20}$/gm,
    enabled: false
  },
];

// 检测文件编码并读取内容
function readFileWithEncoding(filePath: string): string {
  const buffer = fs.readFileSync(filePath);

  // 检测编码
  const detected = jschardet.detect(buffer);
  const encoding = detected.encoding || 'UTF-8';

  console.log(`检测到文件编码: ${encoding} (置信度: ${detected.confidence || 0})`);

  // 处理常见的中文编码别名
  let targetEncoding = encoding;
  if (encoding.toUpperCase() === 'GB2312' || encoding.toUpperCase() === 'GB-2312') {
    targetEncoding = 'GB18030';
  } else if (encoding.toUpperCase() === 'GBK') {
    targetEncoding = 'GB18030';
  }

  // 尝试解码
  try {
    return iconv.decode(buffer, targetEncoding);
  } catch (e) {
    console.warn(`解码失败，使用 UTF-8:`, e);
    return buffer.toString('utf-8');
  }
}

// 选择最合适的目录规则（参考 legado）
function selectBestTocRule(content: string): RegExp | null {
  const previewContent = content.slice(0, 500000); // 只分析前 500KB

  let bestRule: RegExp | null = null;
  let maxMatches = 1;

  const enabledRules = TXT_TOC_RULES.filter(r => r.enabled);

  for (const rule of enabledRules) {
    try {
      const matches = previewContent.match(rule.pattern);
      const count = matches ? matches.length : 0;

      // 验证匹配的合理性：相邻匹配间距不能太小（避免误匹配）
      if (count >= maxMatches) {
        // 检查匹配间距
        let validCount = 0;
        let lastPos = 0;

        const regex = new RegExp(rule.pattern.source, 'gm');
        let match;
        while ((match = regex.exec(previewContent)) !== null) {
          if (lastPos === 0 || match.index - lastPos > 500) {
            // 间距大于500字符才算有效
            validCount++;
            lastPos = match.index;
          }
        }

        if (validCount >= maxMatches) {
          maxMatches = validCount;
          bestRule = rule.pattern;
          console.log(`规则 "${rule.name}" 匹配 ${validCount} 次（有效）`);
        }
      }
    } catch (e) {
      console.warn(`规则 "${rule.name}" 执行失败:`, e);
    }
  }

  if (bestRule) {
    console.log(`选择规则匹配次数最多的: ${maxMatches} 次`);
  } else {
    console.log(`未找到合适的目录规则，将按字数分割`);
  }

  return bestRule;
}

// 解析 EPUB 文件
export async function parseEpub(filePath: string): Promise<{ title: string; chapters: Chapter[] }> {
  const epub = require('epub');
  const book = new epub(filePath);

  return new Promise((resolve, reject) => {
    book.on('error', reject);

    book.on('end', async () => {
      try {
        const chapters: Chapter[] = [];
        const flow = book.flow || [];

        for (let i = 0; i < flow.length; i++) {
          const chapter = flow[i];
          try {
            const content = await new Promise<string>((res, rej) => {
              book.getChapter(chapter.id, (err: any, text: string) => {
                if (err) rej(err);
                else res(text);
              });
            });

            const plainText = extractTextFromHtml(content);
            if (plainText.trim().length > 100) {
              chapters.push({
                title: chapter.title || `第 ${i + 1} 章`,
                content: plainText,
                index: chapters.length
              });
            }
          } catch (e) {
            console.warn(`跳过章节 ${chapter.id}:`, e);
          }
        }

        resolve({
          title: book.metadata?.title || '未命名书籍',
          chapters
        });
      } catch (e) {
        reject(e);
      }
    });

    book.parse();
  });
}

// 从 HTML 中提取纯文本
function extractTextFromHtml(html: string): string {
  let text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  text = text.replace(/<\/?(p|div|br|h[1-6]|li)[^>]*>/gi, '\n');
  text = text.replace(/<[^>]+>/g, '');
  text = text.replace(/&nbsp;/g, ' ');
  text = text.replace(/&lt;/g, '<');
  text = text.replace(/&gt;/g, '>');
  text = text.replace(/&amp;/g, '&');
  text = text.replace(/&quot;/g, '"');
  text = text.replace(/\n{3,}/g, '\n\n');
  text = text.trim();
  return text;
}

// 解析 TXT 文件
export function parseTxt(filePath: string): { title: string; chapters: Chapter[] } {
  const content = readFileWithEncoding(filePath);
  const originalFileName = path.basename(filePath);

  // 选择最合适的目录规则
  const tocRule = selectBestTocRule(content);

  // 解析章节
  const chapters = tocRule
    ? splitChaptersWithRule(content, tocRule)
    : splitChaptersByLength(content); // 无规则时按字数分割

  // 提取书名（从第一章标题或前几行）
  const title = extractTitleFromChapters(chapters, content, originalFileName);

  console.log(`解析 TXT 完成: "${title}", ${chapters.length} 章`);

  return {
    title,
    chapters: chapters.map((ch, index) => ({
      title: ch.title,
      content: ch.content,
      index
    }))
  };
}

// 使用规则分割章节
function splitChaptersWithRule(content: string, pattern: RegExp): { title: string; content: string }[] {
  const chapters: { title: string; content: string }[] = [];

  const matches: { title: string; start: number; end: number }[] = [];

  // 找出所有匹配
  let match;
  const regex = new RegExp(pattern.source, 'gm');
  while ((match = regex.exec(content)) !== null) {
    matches.push({
      title: match[0].trim(),
      start: match.index,
      end: match.index + match[0].length
    });
  }

  if (matches.length === 0) {
    return splitChaptersByLength(content);
  }

  // 检查第一个匹配之前的内容（前言）
  if (matches[0].start > 100) {
    const introContent = content.slice(0, matches[0].start).trim();
    if (introContent.length > 100) {
      chapters.push({
        title: '前言',
        content: introContent
      });
    }
  }

  // 提取每个章节的内容
  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const next = matches[i + 1];

    const start = current.end;
    const end = next ? next.start : content.length;

    const chapterContent = content.slice(start, end).trim();

    // 过滤空章节或过短章节
    if (chapterContent.length > 50) {
      chapters.push({
        title: current.title,
        content: chapterContent
      });
    }
  }

  return chapters;
}

// 无规则时按字数分割
function splitChaptersByLength(content: string): { title: string; content: string }[] {
  const chapters: { title: string; content: string }[] = [];
  const MAX_LENGTH = 10000; // 每章最大字数

  let pos = 0;
  let chapterNum = 1;

  while (pos < content.length) {
    let end = Math.min(pos + MAX_LENGTH, content.length);

    // 寻找换行符作为分割点
    if (end < content.length) {
      for (let i = end; i > pos + MAX_LENGTH / 2; i--) {
        if (content[i] === '\n') {
          end = i;
          break;
        }
      }
    }

    const chapterContent = content.slice(pos, end).trim();
    if (chapterContent.length > 100) {
      chapters.push({
        title: `第 ${chapterNum} 章`,
        content: chapterContent
      });
      chapterNum++;
    }

    pos = end;
  }

  return chapters;
}

// 从章节或内容提取书名
function extractTitleFromChapters(
  chapters: { title: string; content: string }[],
  content: string,
  fileName: string
): string {
  // 尝试从第一章节标题提取（如果标题看起来像书名）
  if (chapters.length > 0) {
    const firstTitle = chapters[0].title;

    // 如果第一个标题是"前言"或"简介"，检查其内容
    if (firstTitle.includes('前言') || firstTitle.includes('简介') || firstTitle.includes('楔子')) {
      const firstContent = chapters[0].content.slice(0, 500);
      // 检查是否有书名格式
      const titleMatch = firstContent.match(/(?:书名|名称|标题)[：:]*[《「『【]([^》」』】]+)[》」』】]/);
      if (titleMatch) {
        return titleMatch[1].trim();
      }
    }

    // 检查标题是否包含书名
    const bookTitleMatch = firstTitle.match(/[《「『【]([^》」』】]+)[》」』】]/);
    if (bookTitleMatch) {
      return bookTitleMatch[1].trim();
    }
  }

  // 从文件开头查找书名
  const introContent = content.slice(0, 1000);
  const patterns = [
    /(?:书名|名称|标题)[：:]*[《「『【]([^》」』】]+)[》」』】]/,
    /[《「『【]([^》」』】]+)[》」』】]/,
    /^([^\n]{2,30})$/m, // 第一行短文本
  ];

  for (const pattern of patterns) {
    const match = introContent.match(pattern);
    if (match && match[1] && match[1].length > 1 && match[1].length < 50) {
      const potentialTitle = match[1].trim();
      // 过滤掉明显不是书名的文本
      if (!/第[一二三四五六七八九十\d]+章/.test(potentialTitle) &&
          !/[。，！？；]$/.test(potentialTitle)) {
        return potentialTitle;
      }
    }
  }

  // 使用文件名（去掉 UUID 和扩展名）
  const cleanFileName = fileName.replace(/^[a-f0-9-]+-/, '').replace(/\.[^.]+$/, '');
  return cleanFileName.length < 100 ? cleanFileName : '未命名小说';
}

// 根据文件扩展名选择解析器
export async function parseBook(filePath: string): Promise<{ title: string; chapters: Chapter[] }> {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.epub') {
    return parseEpub(filePath);
  } else if (ext === '.txt') {
    return parseTxt(filePath);
  } else {
    throw new Error(`不支持的文件格式: ${ext}`);
  }
}