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
    targetEncoding = 'GB18030'; // GB18030 是 GB2312 的超集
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

            // 从 HTML 中提取纯文本
            const plainText = extractTextFromHtml(content);
            if (plainText.trim().length > 100) { // 过滤太短的章节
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
  // 移除 script 和 style 标签
  let text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');

  // 将 p, div, br 等标签替换为换行
  text = text.replace(/<\/?(p|div|br|h[1-6]|li)[^>]*>/gi, '\n');

  // 移除其他 HTML 标签
  text = text.replace(/<[^>]+>/g, '');

  // 解码 HTML 实体
  text = text.replace(/&nbsp;/g, ' ');
  text = text.replace(/&lt;/g, '<');
  text = text.replace(/&gt;/g, '>');
  text = text.replace(/&amp;/g, '&');
  text = text.replace(/&quot;/g, '"');

  // 清理多余空白
  text = text.replace(/\n{3,}/g, '\n\n');
  text = text.trim();

  return text;
}

// 从文件内容中提取书名
function extractTitleFromContent(content: string, fileName: string): string {
  const lines = content.split('\n').slice(0, 20); // 只看前20行

  // 尝试匹配常见的书名格式
  const titlePatterns = [
    /^书名[：:\s]*[《「『【]([^》」』】]+)[》」』】]/,
    /^书名[：:\s]*(.+)$/,
    /^[《「『【]([^》」』】]+)[》」』】]/,
    /^标题[：:\s]*(.+)$/,
    /^名称[：:\s]*(.+)$/,
  ];

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine || trimmedLine.length < 2) continue;

    // 跳过章节标题
    if (/^第[一二三四五六七八九十百千万零\d]+章/.test(trimmedLine)) continue;
    if (/^Chapter\s+\d+/i.test(trimmedLine)) continue;

    // 尝试匹配书名格式
    for (const pattern of titlePatterns) {
      const match = trimmedLine.match(pattern);
      if (match && match[1]) {
        const title = match[1].trim();
        if (title.length > 0 && title.length < 100) {
          return title;
        }
      }
    }

    // 如果第一行是短文本且不包含章节标记，可能是书名
    const isFirstNonEmptyLine = lines.findIndex(l => l.trim().length > 0) === lines.indexOf(line);
    if (isFirstNonEmptyLine && trimmedLine.length < 50 && !/第[一二三四五六七八九十\d]+章/.test(trimmedLine)) {
      // 检查是否看起来像书名（不包含句子标点结尾）
      if (!/[。，！？；]$/.test(trimmedLine)) {
        // 清理可能的作者信息
        const cleanTitle = trimmedLine.replace(/[（(].*作者.*[）)]/, '').replace(/[（(].*[）)]$/, '').trim();
        if (cleanTitle.length > 0 && cleanTitle.length < 50) {
          return cleanTitle;
        }
      }
    }
  }

  // 没找到，尝试从文件名提取（去掉 UUID 前缀）
  const cleanFileName = fileName.replace(/^[a-f0-9-]+-/, '').replace(/\.[^.]+$/, '');
  if (cleanFileName && cleanFileName.length < 100) {
    return cleanFileName;
  }

  return fileName;
}

// 解析 TXT 文件
export function parseTxt(filePath: string): { title: string; chapters: Chapter[] } {
  const content = readFileWithEncoding(filePath);

  // 从文件路径获取原始文件名
  const originalFileName = path.basename(filePath);

  // 尝试从内容中提取书名
  const title = extractTitleFromContent(content, originalFileName);

  // 智能切分章节
  const chapters = splitChapters(content);

  console.log(`解析 TXT 文件，提取书名: "${title}"`);

  return {
    title,
    chapters: chapters.map((ch, index) => ({
      title: ch.title,
      content: ch.content,
      index
    }))
  };
}

// 智能切分章节
interface RawChapter {
  title: string;
  content: string;
}

function splitChapters(content: string): RawChapter[] {
  const chapters: RawChapter[] = [];

  // 常见的章节标题模式
  const chapterPatterns = [
    /^第[一二三四五六七八九十百千万零\d]+章[\s:：]*/m,
    /^第[\d]+章[\s:：]*/m,
    /^Chapter\s+\d+[\s:：]*/im,
    /^CHAPTER\s+\d+[\s:：]*/m,
    /^[\d]+[\s:：]+/m,
    /^[一二三四五六七八九十][\s、\.]/m
  ];

  // 尝试找到章节分隔
  const lines = content.split('\n');
  let currentChapter: RawChapter | null = null;
  let chapterContent: string[] = [];

  for (const line of lines) {
    const trimmedLine = line.trim();
    let isChapterStart = false;
    let chapterTitle = trimmedLine;

    // 检查是否是章节标题
    for (const pattern of chapterPatterns) {
      if (pattern.test(trimmedLine)) {
        isChapterStart = true;
        break;
      }
    }

    // 额外的启发式：短行且没有标点符号结尾
    if (!isChapterStart && trimmedLine.length > 0 && trimmedLine.length < 30) {
      const noEndingPunct = !/[。，！？；：""''（）,.!?;:]/.test(trimmedLine.slice(-1));
      const hasChineseNumber = /[一二三四五六七八九十第章]/.test(trimmedLine);
      if (noEndingPunct || hasChineseNumber) {
        isChapterStart = true;
        chapterTitle = trimmedLine;
      }
    }

    if (isChapterStart && currentChapter) {
      // 保存当前章节
      const content = chapterContent.join('\n').trim();
      if (content.length > 100) {
        chapters.push({
          title: currentChapter.title,
          content
        });
      }
      chapterContent = [];
    }

    if (isChapterStart) {
      currentChapter = { title: chapterTitle || `第 ${chapters.length + 1} 章`, content: '' };
    } else if (currentChapter) {
      chapterContent.push(line);
    } else {
      // 序言或前言内容
      chapterContent.push(line);
    }
  }

  // 保存最后一个章节
  if (currentChapter && chapterContent.length > 0) {
    const content = chapterContent.join('\n').trim();
    if (content.length > 100) {
      chapters.push({
        title: currentChapter.title,
        content
      });
    }
  }

  // 如果没有识别出章节，将整个文件作为一个章节
  if (chapters.length === 0) {
    chapters.push({
      title: '全文',
      content: content.trim()
    });
  }

  return chapters;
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
