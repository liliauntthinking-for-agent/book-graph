import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import * as fs from 'fs';
import { parseBook } from './parser';
import { analyzeChapters, buildBookData, getDataUpToChapter, extractBookTitle } from './analyzer';
import { BookData, Character, Relation } from './types';

const router = Router();

// 分析任务状态
interface AnalysisTask {
  bookId: string;
  title: string;
  status: 'pending' | 'parsing' | 'analyzing' | 'building' | 'completed' | 'failed';
  progress: number;
  message: string;
  totalChapters: number;
  analyzedChapters: number;
  createdAt: string;
  error?: string;
}

// 内存存储
const bookDataStore = new Map<string, BookData>();
const analysisTasks = new Map<string, AnalysisTask>();

// 获取数据目录路径
function getDataDir(): string {
  return path.join(__dirname, '../data');
}

// 获取数据文件路径
function getDataFilePath(bookId: string): string {
  const dataDir = getDataDir();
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

// 启动时加载所有历史数据
function loadAllBookData(): void {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    return;
  }

  const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.json'));
  console.log(`发现 ${files.length} 个历史书籍数据文件`);

  for (const file of files) {
    const bookId = file.replace('.json', '');
    const bookData = loadBookData(bookId);
    if (bookData) {
      bookDataStore.set(bookId, bookData);
      console.log(`已加载: ${bookData.title} (${bookData.totalChapters} 章)`);
    }
  }
}

// 导出初始化函数，在服务器启动时调用
export function initializeDataStore(): void {
  loadAllBookData();
}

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
  limits: { fileSize: 50 * 1024 * 1024 },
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

// 后台分析任务
async function runAnalysisTask(bookId: string, filePath: string) {
  const task = analysisTasks.get(bookId);
  if (!task) return;

  try {
    // 解析阶段
    task.status = 'parsing';
    task.message = '正在解析文件结构...';
    task.progress = 5;
    console.log(`[${bookId}] 开始解析文件`);

    const { title: parsedTitle, chapters } = await parseBook(filePath);

    // 用 AI 从第一章内容提取书名
    task.message = '正在识别书名...';
    task.progress = 8;
    console.log(`[${bookId}] 正在用 AI 提取书名`);

    const firstChapterContent = chapters[0]?.content || '';
    const title = await extractBookTitle(firstChapterContent);

    task.title = title;
    task.totalChapters = chapters.length;
    task.message = `解析完成，共 ${chapters.length} 章`;
    task.progress = 10;
    console.log(`[${bookId}] 解析完成: ${title}, ${chapters.length} 章`);

    // 分析阶段
    task.status = 'analyzing';
    const chaptersToAnalyze = chapters.slice(0, 100); // 限制前100章
    task.message = `开始分析前 ${chaptersToAnalyze.length} 章...`;

    const analyses = await analyzeChapters(chaptersToAnalyze, (current, total, batchNum, totalBatches) => {
      task.analyzedChapters = current;
      task.progress = 10 + Math.round((current / total) * 85); // 10%-95%
      task.message = `正在分析第 ${current}-${Math.min(current + 9, total)} 章 (${batchNum}/${totalBatches}批次)`;
    });

    // 构建阶段
    task.status = 'building';
    task.message = '正在构建人物图谱...';
    task.progress = 95;
    console.log(`[${bookId}] 开始构建图谱`);

    const bookData = buildBookData(bookId, title, analyses);

    // 保存数据
    bookDataStore.set(bookId, bookData);
    saveBookData(bookData);

    // 删除上传文件
    fs.unlinkSync(filePath);

    // 完成
    task.status = 'completed';
    task.message = '分析完成';
    task.progress = 100;
    task.analyzedChapters = chaptersToAnalyze.length;
    console.log(`[${bookId}] 分析完成，共 ${bookData.allCharacters.size} 个人物`);

  } catch (error) {
    task.status = 'failed';
    task.error = error instanceof Error ? error.message : '未知错误';
    task.message = `分析失败: ${task.error}`;
    console.error(`[${bookId}] 分析失败:`, error);

    // 删除上传文件
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

// 上传文件（立即返回，后台分析）
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '没有上传文件' });
    }

    const bookId = uuidv4();
    const filePath = req.file.path;

    // 创建分析任务
    const task: AnalysisTask = {
      bookId,
      title: req.file.originalname.replace(/\.[^.]+$/, ''),
      status: 'pending',
      progress: 0,
      message: '等待分析...',
      totalChapters: 0,
      analyzedChapters: 0,
      createdAt: new Date().toISOString()
    };
    analysisTasks.set(bookId, task);

    // 立即返回，启动后台任务
    res.json({
      success: true,
      bookId,
      title: task.title,
      message: '文件已上传，正在后台分析'
    });

    // 启动后台分析（不阻塞响应）
    runAnalysisTask(bookId, filePath).catch(err => {
      console.error(`后台分析任务错误:`, err);
    });

  } catch (error) {
    console.error('上传处理失败:', error);
    res.status(500).json({
      error: '处理文件失败',
      message: error instanceof Error ? error.message : '未知错误'
    });
  }
});

// 获取分析任务列表
router.get('/tasks', (req, res) => {
  const tasks = Array.from(analysisTasks.values())
    .filter(t => t.status !== 'completed') // 只返回未完成的任务
    .map(t => ({
      bookId: t.bookId,
      title: t.title,
      status: t.status,
      progress: t.progress,
      message: t.message,
      totalChapters: t.totalChapters,
      analyzedChapters: t.analyzedChapters,
      createdAt: t.createdAt,
      error: t.error
    }));
  res.json(tasks);
});

// 获取单个任务状态
router.get('/tasks/:id', (req, res) => {
  const { id } = req.params;
  const task = analysisTasks.get(id);

  if (!task) {
    // 检查是否已完成的书籍
    const bookData = bookDataStore.get(id) || loadBookData(id);
    if (bookData) {
      return res.json({
        bookId: id,
        title: bookData.title,
        status: 'completed',
        progress: 100,
        message: '分析已完成',
        totalChapters: bookData.totalChapters,
        analyzedChapters: bookData.totalChapters
      });
    }
    return res.status(404).json({ error: '任务不存在' });
  }

  res.json({
    bookId: task.bookId,
    title: task.title,
    status: task.status,
    progress: task.progress,
    message: task.message,
    totalChapters: task.totalChapters,
    analyzedChapters: task.analyzedChapters,
    createdAt: task.createdAt,
    error: task.error
  });
});

// 获取书籍列表（已完成的）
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

  let bookData = bookDataStore.get(id);
  if (!bookData) {
    const loaded = loadBookData(id);
    if (loaded) {
      bookData = loaded;
      bookDataStore.set(id, loaded);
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

  let bookData = bookDataStore.get(id);
  if (!bookData) {
    const loaded = loadBookData(id);
    if (loaded) {
      bookData = loaded;
      bookDataStore.set(id, loaded);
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

// 获取人物详情（根据章节过滤）
router.get('/books/:id/characters/:name', (req, res) => {
  const { id, name } = req.params;
  const chapterIndex = parseInt(req.query.chapter as string) || 0;

  let bookData = bookDataStore.get(id);
  if (!bookData) {
    const loaded = loadBookData(id);
    if (loaded) {
      bookData = loaded;
      bookDataStore.set(id, loaded);
    }
  }

  if (!bookData) {
    return res.status(404).json({ error: '书籍不存在' });
  }

  const character = bookData.allCharacters.get(name);
  if (!character) {
    return res.status(404).json({ error: '人物不存在' });
  }

  // 根据章节过滤出场记录和关系
  const filteredAppearances = (character.appearances || []).filter(
    a => a.chapterIndex <= chapterIndex
  );

  const filteredRelations = (character.relations || []).filter(
    r => r.chapter <= chapterIndex
  );

  // 从多条关系中取最优的那条（strength 最高且最新）
  const bestRelationsMap = new Map<string, { to: string; type: string; strength: number; chapter: number }>();
  for (const rel of filteredRelations) {
    const existing = bestRelationsMap.get(rel.to);
    if (!existing) {
      bestRelationsMap.set(rel.to, rel);
    } else {
      // strength 更高则替换，相同则取章节更大
      if (rel.strength > existing.strength || (rel.strength === existing.strength && rel.chapter > existing.chapter)) {
        bestRelationsMap.set(rel.to, rel);
      }
    }
  }

  // 根据章节过滤别名历史
  const filteredAliases = (character.aliasesHistory || [])
    .filter(a => a.chapter <= chapterIndex)
    .map(a => a.name);

  // 根据章节过滤简介历史，取最新的一条
  const filteredDescriptionHistory = (character.descriptionHistory || [])
    .filter(d => d.chapter <= chapterIndex);
  const filteredDescription = filteredDescriptionHistory.length > 0
    ? filteredDescriptionHistory[filteredDescriptionHistory.length - 1].description
    : '';

  res.json({
    name: character.name,
    role: character.role,
    aliases: filteredAliases,
    description: filteredDescription,
    appearances: filteredAppearances,
    relations: Array.from(bestRelationsMap.values())
  });
});

// 删除书籍（同时删除任务）
router.delete('/books/:id', (req, res) => {
  const { id } = req.params;

  bookDataStore.delete(id);
  analysisTasks.delete(id);

  const dataPath = getDataFilePath(id);
  if (fs.existsSync(dataPath)) {
    fs.unlinkSync(dataPath);
  }

  res.json({ success: true });
});

export default router;