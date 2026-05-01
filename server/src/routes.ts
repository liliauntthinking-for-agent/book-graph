import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import * as fs from 'fs';
import { parseBook } from './parser';
import { analyzeChapters, buildBookData, extractBookTitle } from './analyzer';
import { BookData } from './types';
import * as db from './db/repository';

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
  try {
    // 解析阶段
    await db.updateAnalysisTask(bookId, {
      status: 'parsing',
      message: '正在解析文件结构...',
      progress: 5,
    });
    console.log(`[${bookId}] 开始解析文件`);

    const { title: parsedTitle, chapters } = await parseBook(filePath);

    // 用 AI 从第一章内容提取书名
    await db.updateAnalysisTask(bookId, {
      message: '正在识别书名...',
      progress: 8,
    });
    console.log(`[${bookId}] 正在用 AI 提取书名`);

    const firstChapterContent = chapters[0]?.content || '';
    const title = await extractBookTitle(firstChapterContent);

    await db.updateAnalysisTask(bookId, {
      title,
      totalChapters: chapters.length,
      message: `解析完成，共 ${chapters.length} 章`,
      progress: 10,
    });
    console.log(`[${bookId}] 解析完成: ${title}, ${chapters.length} 章`);

    // 分析阶段
    const chaptersToAnalyze = chapters.slice(0, 100); // 限制前100章
    await db.updateAnalysisTask(bookId, {
      status: 'analyzing',
      message: `开始分析前 ${chaptersToAnalyze.length} 章...`,
    });

    const analyses = await analyzeChapters(
      chaptersToAnalyze,
      async (current, total, batchNum, totalBatches) => {
        await db.updateAnalysisTask(bookId, {
          analyzedChapters: current,
          progress: 10 + Math.round((current / total) * 85), // 10%-95%
          message: `正在分析第 ${current}-${Math.min(current + 9, total)} 章 (${batchNum}/${totalBatches}批次)`,
        });
      }
    );

    // 构建阶段
    await db.updateAnalysisTask(bookId, {
      status: 'building',
      message: '正在构建人物图谱...',
      progress: 95,
    });
    console.log(`[${bookId}] 开始构建图谱`);

    const bookData = buildBookData(bookId, title, analyses);

    // 导入数据库
    await db.importBookData(bookData);

    // 删除上传文件
    fs.unlinkSync(filePath);

    // 完成
    await db.updateAnalysisTask(bookId, {
      status: 'completed',
      message: '分析完成',
      progress: 100,
      analyzedChapters: chaptersToAnalyze.length,
    });
    console.log(`[${bookId}] 分析完成，共 ${bookData.allCharacters.size} 个人物`);

  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : '未知错误';
    await db.updateAnalysisTask(bookId, {
      status: 'failed',
      error: errorMsg,
      message: `分析失败: ${errorMsg}`,
    });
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
    await db.createAnalysisTask({
      bookId,
      title: req.file.originalname.replace(/\.[^.]+$/, ''),
    });

    // 立即返回，启动后台任务
    res.json({
      success: true,
      bookId,
      title: req.file.originalname.replace(/\.[^.]+$/, ''),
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
router.get('/tasks', async (req, res) => {
  const tasks = await db.getActiveAnalysisTasks();
  res.json(tasks.map(t => ({
    bookId: t.bookId,
    title: t.title,
    status: t.status,
    progress: t.progress,
    message: t.message,
    totalChapters: t.totalChapters,
    analyzedChapters: t.analyzedChapters,
    createdAt: t.createdAt.toISOString(),
    error: t.error
  })));
});

// 获取单个任务状态
router.get('/tasks/:id', async (req, res) => {
  const { id } = req.params;
  const task = await db.getAnalysisTask(id);

  if (!task) {
    // 检查是否已完成的书籍
    const book = await db.getBook(id);
    if (book) {
      return res.json({
        bookId: id,
        title: book.title,
        status: 'completed',
        progress: 100,
        message: '分析已完成',
        totalChapters: book.totalChapters,
        analyzedChapters: book.totalChapters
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
    createdAt: task.createdAt.toISOString(),
    error: task.error
  });
});

// 获取书籍列表（已完成的）
router.get('/books', async (req, res) => {
  const books = await db.getAllBooks();
  res.json(books.map(b => ({
    id: b.id,
    title: b.title,
    totalChapters: b.totalChapters,
    characterCount: b.characterCount,
    relationCount: b.relationCount,
    createdAt: b.createdAt.toISOString()
  })));
});

// 获取书籍数据
router.get('/books/:id', async (req, res) => {
  const { id } = req.params;
  const bookData = await db.getBook(id);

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
router.get('/books/:id/graph', async (req, res) => {
  const { id } = req.params;
  const chapterIndex = parseInt(req.query.chapter as string) || 0;

  const data = await db.getGraphUpToChapter(id, chapterIndex);

  if (data.characters.size === 0) {
    return res.status(404).json({ error: '书籍不存在' });
  }

  res.json({
    chapterIndex,
    characters: Array.from(data.characters.values()),
    relations: data.relations
  });
});

// 获取人物详情（根据章节过滤）
router.get('/books/:id/characters/:name', async (req, res) => {
  const { id, name } = req.params;
  const chapterIndex = parseInt(req.query.chapter as string) || 0;

  const detail = await db.getCharacterDetail(id, name, chapterIndex);

  if (!detail) {
    return res.status(404).json({ error: '人物不存在' });
  }

  res.json(detail);
});

// 删除书籍（同时删除任务）
router.delete('/books/:id', async (req, res) => {
  const { id } = req.params;

  await db.deleteAnalysisTask(id);
  await db.deleteBook(id);

  res.json({ success: true });
});

export default router;