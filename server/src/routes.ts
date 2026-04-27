import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import * as fs from 'fs';
import { parseBook } from './parser';
import { analyzeChapters, buildBookData, getDataUpToChapter } from './analyzer';
import { BookData, Character, Relation } from './types';

const router = Router();

// 配置 multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.epub', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('只支持 EPUB 和 TXT 文件'));
    }
  }
});

// 内存存储的书籍数据
const bookDataStore = new Map<string, BookData>();

// 获取数据文件路径
function getDataFilePath(bookId: string): string {
  const dataDir = path.join(__dirname, '../data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, `${bookId}.json`);
}

// 保存书籍数据到文件
function saveBookData(bookData: BookData): void {
  const dataPath = getDataFilePath(bookData.id);
  const dataToSave = {
    ...bookData,
    allCharacters: Array.from(bookData.allCharacters.entries())
  };
  fs.writeFileSync(dataPath, JSON.stringify(dataToSave, null, 2), 'utf-8');
}

// 从文件加载书籍数据
function loadBookData(bookId: string): BookData | null {
  const dataPath = getDataFilePath(bookId);
  if (!fs.existsSync(dataPath)) {
    return null;
  }
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
  return {
    ...data,
    allCharacters: new Map(data.allCharacters)
  };
}

// 上传并分析文件
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '没有上传文件' });
    }

    const filePath = req.file.path;
    const bookId = uuidv4();

    console.log(`开始解析文件: ${req.file.originalname}`);

    // 解析书籍
    const { title, chapters } = await parseBook(filePath);

    console.log(`解析完成: ${title}, 共 ${chapters.length} 章`);

    // 限制只分析前 100 章（测试用）
    const chaptersToAnalyze = chapters.slice(0, 100);
    console.log(`将分析前 ${chaptersToAnalyze.length} 章`);

    // 开始分析
    const analyses = await analyzeChapters(chaptersToAnalyze, (current, total) => {
      console.log(`分析进度: ${current}/${total}`);
    });

    // 构建书籍数据
    const bookData = buildBookData(bookId, title, analyses);

    // 保存到内存和文件
    bookDataStore.set(bookId, bookData);
    saveBookData(bookData);

    // 删除上传的文件
    fs.unlinkSync(filePath);

    res.json({
      success: true,
      bookId,
      title,
      totalChapters: chapters.length
    });
  } catch (error) {
    console.error('上传处理失败:', error);
    res.status(500).json({
      error: '处理文件失败',
      message: error instanceof Error ? error.message : '未知错误'
    });
  }
});

// 获取书籍列表
router.get('/books', (req, res) => {
  const books = Array.from(bookDataStore.values()).map(book => ({
    id: book.id,
    title: book.title,
    totalChapters: book.totalChapters,
    createdAt: book.createdAt
  }));
  res.json(books);
});

// 获取书籍数据
router.get('/books/:id', (req, res) => {
  const { id } = req.params;

  // 先尝试从内存获取
  let bookData = bookDataStore.get(id);

  // 如果内存没有，尝试从文件加载
  if (!bookData) {
    const loaded = loadBookData(id);
    if (loaded) {
      bookData = loaded; bookDataStore.set(id, loaded);
    }
  }

  if (!bookData) {
    return res.status(404).json({ error: '书籍不存在' });
  }

  res.json({
    id: bookData.id,
    title: bookData.title,
    totalChapters: bookData.totalChapters,
    chapters: bookData.chapters.map(ch => ({
      index: ch.chapterIndex,
      title: ch.chapterTitle,
      summary: ch.chapter_summary
    })),
    allCharacters: Array.from(bookData.allCharacters.values())
  });
});

// 获取截至某章节的图谱数据
router.get('/books/:id/graph', (req, res) => {
  const { id } = req.params;
  const chapterIndex = parseInt(req.query.chapter as string) || 0;

  // 先尝试从内存获取
  let bookData = bookDataStore.get(id);

  // 如果内存没有，尝试从文件加载
  if (!bookData) {
    const loaded = loadBookData(id);
    if (loaded) {
      bookData = loaded; bookDataStore.set(id, loaded);
    }
  }

  if (!bookData) {
    return res.status(404).json({ error: '书籍不存在' });
  }

  const data = getDataUpToChapter(bookData, chapterIndex);

  res.json({
    chapterIndex,
    characters: Array.from(data.characters.values()),
    relations: data.relations
  });
});

// 获取人物详情
router.get('/books/:id/characters/:name', (req, res) => {
  const { id, name } = req.params;

  // 先尝试从内存获取
  let bookData = bookDataStore.get(id);

  // 如果内存没有，尝试从文件加载
  if (!bookData) {
    const loaded = loadBookData(id);
    if (loaded) {
      bookData = loaded; bookDataStore.set(id, loaded);
    }
  }

  if (!bookData) {
    return res.status(404).json({ error: '书籍不存在' });
  }

  // 查找人物信息
  const character = bookData.allCharacters.get(name);
  if (!character) {
    return res.status(404).json({ error: '人物不存在' });
  }

  // 收集该人物的出场章节和关系
  const appearances: { chapterIndex: number; chapterTitle: string; summary: string }[] = [];
  const relations: { to: string; type: string; strength: number; chapter: number }[] = [];

  for (const chapter of bookData.chapters) {
    const hasChar = chapter.characters.some(c => c.name === name);
    if (hasChar) {
      appearances.push({
        chapterIndex: chapter.chapterIndex,
        chapterTitle: chapter.chapterTitle,
        summary: chapter.chapter_summary
      });
    }

    for (const rel of chapter.relations) {
      if (rel.from === name || rel.to === name) {
        relations.push({
          to: rel.from === name ? rel.to : rel.from,
          type: rel.type,
          strength: rel.strength,
          chapter: chapter.chapterIndex
        });
      }
    }
  }

  res.json({
    name: character.name,
    role: character.role,
    appearances,
    relations
  });
});

// 删除书籍
router.delete('/books/:id', (req, res) => {
  const { id } = req.params;

  bookDataStore.delete(id);

  // 删除数据文件
  const dataPath = getDataFilePath(id);
  if (fs.existsSync(dataPath)) {
    fs.unlinkSync(dataPath);
  }

  res.json({ success: true });
});

export default router;
