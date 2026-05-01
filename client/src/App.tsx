import { useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Network,
  Clock,
  Spinner,
  Trash,
  X,
  Upload,
  MagnifyingGlass,
  FileText,
  Hammer,
  CheckCircle,
  WarningCircle,
  Heart,
  ArrowClockwise
} from '@phosphor-icons/react';
import { Header } from './components/Header';
import FileUpload from './components/FileUpload';
import { GraphVisualization } from './components/GraphVisualization';
import { DemoGraphVisualization } from './components/DemoGraphVisualization';
import TimelineSlider from './components/TimelineSlider';
import CharacterList from './components/CharacterList';
import { CharacterDetail } from './components/CharacterDetail';
import { useApi, AnalysisTask } from './hooks/useApi';
import type { Character, Relation, BookInfo, CharacterDetail as CharacterDetailType } from './types';

// 示例数据 - 红楼梦人物关系（较小权重用于展示）
const DEMO_CHARACTERS: Character[] = [
  { name: '贾宝玉', role: '主角', weight: 500 },
  { name: '林黛玉', role: '主角', weight: 450 },
  { name: '薛宝钗', role: '主角', weight: 420 },
  { name: '王熙凤', role: '配角', weight: 350 },
  { name: '贾母', role: '配角', weight: 300 },
  { name: '贾政', role: '配角', weight: 250 },
  { name: '王夫人', role: '配角', weight: 220 },
  { name: '史湘云', role: '配角', weight: 200 },
  { name: '探春', role: '配角', weight: 180 },
  { name: '迎春', role: '配角', weight: 160 },
  { name: '惜春', role: '配角', weight: 140 },
  { name: '妙玉', role: '配角', weight: 120 },
  { name: '袭人', role: '配角', weight: 110 },
  { name: '晴雯', role: '配角', weight: 100 },
  { name: '紫鹃', role: '配角', weight: 90 },
];

const DEMO_RELATIONS: Relation[] = [
  { from: '贾宝玉', to: '林黛玉', type: '知己/恋人', strength: 5, chapter: 1, summary: '知己恋人' },
  { from: '贾宝玉', to: '薛宝钗', type: '夫妻', strength: 4, chapter: 1, summary: '夫妻' },
  { from: '林黛玉', to: '薛宝钗', type: '姐妹/情敌', strength: 3, chapter: 1, summary: '姐妹情敌' },
  { from: '贾宝玉', to: '王熙凤', type: '堂嫂', strength: 3, chapter: 1, summary: '堂嫂' },
  { from: '贾宝玉', to: '贾母', type: '祖孙', strength: 5, chapter: 1, summary: '祖孙' },
  { from: '贾宝玉', to: '贾政', type: '父子', strength: 4, chapter: 1, summary: '父子' },
  { from: '贾宝玉', to: '王夫人', type: '母子', strength: 4, chapter: 1, summary: '母子' },
  { from: '贾宝玉', to: '袭人', type: '主仆', strength: 4, chapter: 1, summary: '主仆' },
  { from: '贾宝玉', to: '晴雯', type: '主仆', strength: 3, chapter: 1, summary: '主仆' },
  { from: '林黛玉', to: '贾母', type: '祖孙', strength: 4, chapter: 1, summary: '祖孙' },
  { from: '林黛玉', to: '紫鹃', type: '主仆', strength: 4, chapter: 1, summary: '主仆' },
  { from: '王熙凤', to: '贾母', type: '祖孙', strength: 3, chapter: 1, summary: '祖孙' },
  { from: '贾母', to: '史湘云', type: '祖孙', strength: 3, chapter: 1, summary: '祖孙' },
  { from: '贾宝玉', to: '史湘云', type: '兄妹', strength: 3, chapter: 1, summary: '兄妹' },
  { from: '贾宝玉', to: '探春', type: '兄妹', strength: 3, chapter: 1, summary: '兄妹' },
  { from: '探春', to: '王夫人', type: '母女', strength: 3, chapter: 1, summary: '母女' },
  { from: '妙玉', to: '贾宝玉', type: '知己', strength: 2, chapter: 1, summary: '知己' },
];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 80, damping: 20 }
  }
};

function App() {
  const [view, setView] = useState<'upload' | 'graph'>('upload');
  const [bookInfo, setBookInfo] = useState<BookInfo | null>(null);
  const [currentChapter, setCurrentChapter] = useState(0);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [relations, setRelations] = useState<Relation[]>([]);
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(null);
  const [characterDetail, setCharacterDetail] = useState<CharacterDetailType | null>(null);
  const [bookHistory, setBookHistory] = useState<BookInfo[]>([]);
  const [analysisTasks, setAnalysisTasks] = useState<AnalysisTask[]>([]);
  const [failedTaskInfo, setFailedTaskInfo] = useState<{ bookId: string; title: string } | null>(null);

  const { error, getGraphData, getBook, getBooks, getTasks, deleteBook } = useApi();
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        const books = await getBooks();
        setBookHistory(books);
        const tasks = await getTasks();
        setAnalysisTasks(tasks);
      } catch (err) {
        console.error('加载数据失败:', err);
      }
    };
    loadData();
  }, [getBooks, getTasks]);

  // 轮询分析任务进度
  useEffect(() => {
    // 只有在有任务时才启动轮询
    if (analysisTasks.length === 0) {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      return;
    }

    const pollTasks = async () => {
      try {
        const tasks = await getTasks();
        setAnalysisTasks(tasks);

        // 检查哪些任务消失了（完成或失败）
        const disappearedTasks = analysisTasks.filter(t => !tasks.some(nt => nt.bookId === t.bookId));

        if (disappearedTasks.length > 0) {
          // 停止轮询
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }

          // 刷新书籍列表
          const books = await getBooks();
          setBookHistory(books);

          // 检查是否有失败的任务（消失但没有产生书籍数据）
          for (const disappeared of disappearedTasks) {
            const hasBook = books.some(b => b.id === disappeared.bookId);
            if (!hasBook) {
              // 完全失败，设置失败提示
              setFailedTaskInfo({ bookId: disappeared.bookId, title: disappeared.title });
            }
          }
          return;
        }

        // 如果任务列表变空
        if (tasks.length === 0) {
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
          const books = await getBooks();
          setBookHistory(books);
          return;
        }
      } catch (err) {
        console.error('轮询任务失败:', err);
      }
    };

    pollIntervalRef.current = setInterval(pollTasks, 3000);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [analysisTasks, getTasks, getBooks]);

  const handleDeleteBook = useCallback(async (bookId: string, event: React.MouseEvent) => {
    event.stopPropagation();

    if (!confirm('确定要删除这本书的分析数据吗？')) {
      return;
    }

    try {
      await deleteBook(bookId);
      setBookHistory(bookHistory.filter(b => b.id !== bookId));
    } catch (err) {
      console.error('删除失败:', err);
      alert('删除失败');
    }
  }, [deleteBook, bookHistory]);

  const handleSelectHistoryBook = useCallback(async (bookId: string) => {
    try {
      const book = await getBook(bookId);
      setBookInfo(book);
      setCurrentChapter(0);
      setView('graph');

      const graphData = await getGraphData(bookId, 0);
      setCharacters(graphData.characters);
      setRelations(graphData.relations);
    } catch (err) {
      console.error('加载书籍失败:', err);
    }
  }, [getBook, getGraphData]);

  const handleUploadSuccess = useCallback(async (_bookId: string) => {
    const tasks = await getTasks();
    setAnalysisTasks(tasks);
  }, [getTasks]);

  // 处理从 Header 直接上传文件
  const handleUploadFile = useCallback(async (file: File) => {
    const allowedTypes = ['.epub', '.txt'];
    const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!allowedTypes.includes(fileExt)) {
      alert('只支持 EPUB 和 TXT 格式');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      alert('文件大小不能超过 50MB');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || '上传失败');
      }

      const data = await response.json();

      if (data.success) {
        // 切换到首页查看分析进度
        setView('upload');
        setBookInfo(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        // 刷新任务列表
        const tasks = await getTasks();
        setAnalysisTasks(tasks);
      }
    } catch (err) {
      console.error('上传失败:', err);
      alert(err instanceof Error ? err.message : '上传失败');
    }
  }, [getTasks]);

  // 处理重试上传（带文件）
  const handleRetryUpload = useCallback(async (bookId: string, file: File) => {
    const allowedTypes = ['.epub', '.txt'];
    const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!allowedTypes.includes(fileExt)) {
      alert('只支持 EPUB 和 TXT 格式');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      alert('文件大小不能超过 50MB');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`/api/retry/${bookId}/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || '重试失败');
      }

      const data = await response.json();

      if (data.success) {
        // 刷新任务列表
        const tasks = await getTasks();
        setAnalysisTasks(tasks);
        // 清除失败提示
        setFailedTaskInfo(null);
      }
    } catch (err) {
      console.error('重试上传失败:', err);
      alert(err instanceof Error ? err.message : '重试上传失败');
    }
  }, [getTasks]);

  const handleChapterChange = useCallback(async (chapter: number) => {
    if (!bookInfo) return;

    setCurrentChapter(chapter);

    try {
      const graphData = await getGraphData(bookInfo.id, chapter);
      setCharacters(graphData.characters);
      setRelations(graphData.relations);
    } catch (err) {
      console.error('获取图谱数据失败:', err);
    }
  }, [bookInfo, getGraphData]);

  const handleSelectCharacter = useCallback(async (name: string | null) => {
    setSelectedCharacter(name);
    if (!name || !bookInfo) {
      setCharacterDetail(null);
      return;
    }
    try {
      const res = await fetch(`/api/books/${bookInfo.id}/characters/${encodeURIComponent(name)}?chapter=${currentChapter}`);
      if (res.ok) {
        setCharacterDetail(await res.json());
      }
    } catch (err) {
      console.error('获取人物详情失败:', err);
    }
  }, [bookInfo, currentChapter]);

  const getStatusInfo = (status: AnalysisTask['status']) => {
    switch (status) {
      case 'pending':
        return { color: 'text-slate-500', bg: 'bg-slate-100', icon: Clock, label: '等待中' };
      case 'parsing':
        return { color: 'text-cyan-600', bg: 'bg-cyan-50', icon: FileText, label: '解析中' };
      case 'analyzing':
        return { color: 'text-amber-600', bg: 'bg-amber-50', icon: MagnifyingGlass, label: '分析中' };
      case 'building':
        return { color: 'text-teal-600', bg: 'bg-teal-50', icon: Hammer, label: '构建中' };
      case 'completed':
        return { color: 'text-emerald-600', bg: 'bg-emerald-50', icon: CheckCircle, label: '已完成' };
      case 'failed':
        return { color: 'text-rose-600', bg: 'bg-rose-50', icon: WarningCircle, label: '失败' };
      default:
        return { color: 'text-slate-500', bg: 'bg-slate-100', icon: Spinner, label: status };
    }
  };

  return (
    <div className="min-h-[100dvh] bg-slate-50">
      <Header
        bookTitle={bookInfo?.title || null}
        currentView={view}
        onUploadFile={handleUploadFile}
        onUploadNew={() => {
          setView('upload');
          setBookInfo(null);
          setCharacters([]);
          setRelations([]);
          setSelectedCharacter(null);
          setCharacterDetail(null);
          // 滚动到顶部
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AnimatePresence mode="wait">
          {view === 'upload' ? (
            <motion.div key="upload" initial="hidden" animate="visible" exit={{ opacity: 0 }}>
              {/* Hero Section - Split layout with demo graph */}
              <motion.section variants={fadeUp} className="mb-16">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                  {/* Left: Upload section */}
                  <div className="space-y-6">
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="inline-flex items-center px-3 py-1.5 rounded-full bg-teal-50 border border-teal-100"
                    >
                      <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                      <span className="ml-2 text-sm font-medium text-teal-700">AI 智能分析</span>
                    </motion.div>

                    <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-slate-900">
                      探索书中<br />
                      <span className="text-teal-600">人物世界</span>
                    </h1>

                    <p className="text-lg text-slate-600 leading-relaxed">
                      上传 EPUB 或 TXT 电子书，AI 自动提取人物关系，
                      生成可视化图谱，用时间轴探索人物网络演进。
                    </p>

                    {/* Upload card */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                      <FileUpload onUploadSuccess={handleUploadSuccess} />
                    </motion.div>

                    {error && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2"
                      >
                        <WarningCircle size={20} weight="fill" />
                        {error}
                      </motion.div>
                    )}

                    {/* Quick features */}
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.3 }}
                      className="flex flex-wrap gap-2"
                    >
                      {[
                        { icon: Upload, text: '支持 EPUB/TXT' },
                        { icon: Brain, text: '逐章分析' },
                        { icon: Network, text: '关系图谱' },
                        { icon: Clock, text: '时间轴' },
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-sm text-slate-600">
                          <item.icon size={14} weight="duotone" className="text-teal-500" />
                          {item.text}
                        </div>
                      ))}
                    </motion.div>
                  </div>

                  {/* Right: Demo graph - 红楼梦示例 */}
                  <motion.div
                    initial={{ opacity: 0, x: 40 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3, type: "spring", stiffness: 60 }}
                    className="relative"
                  >
                    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
                      {/* Demo header */}
                      <div className="px-5 py-4 bg-gradient-to-r from-rose-50 to-teal-50 border-b border-slate-200">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-400 to-rose-500 flex items-center justify-center">
                              <BookOpen size={20} weight="duotone" className="text-white" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-slate-900">红楼梦</h3>
                              <p className="text-xs text-slate-500">示例图谱 · 120章</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <span className="px-2 py-1 rounded-lg bg-rose-100 text-rose-700">15 人物</span>
                            <span className="px-2 py-1 rounded-lg bg-teal-100 text-teal-700">17 关系</span>
                          </div>
                        </div>
                      </div>

                      {/* Demo graph */}
                      <div className="h-[340px] relative bg-gradient-to-br from-slate-50 to-teal-50/30">
                        <DemoGraphVisualization
                          characters={DEMO_CHARACTERS}
                          relations={DEMO_RELATIONS}
                        />
                        {/* Overlay hint */}
                        <div className="absolute bottom-3 left-4 right-4 text-center">
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.8 }}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/90 backdrop-blur-sm shadow-sm text-sm text-slate-600"
                          >
                            <ArrowRight size={16} weight="duotone" className="text-teal-500" />
                            上传书籍即可生成类似图谱
                          </motion.div>
                        </div>
                      </div>

                      {/* Demo character preview */}
                      <div className="px-5 py-3 bg-slate-50 border-t border-slate-200">
                        <div className="flex items-center gap-2 overflow-x-auto">
                          <span className="text-xs text-slate-500 shrink-0">主要人物：</span>
                          {['贾宝玉', '林黛玉', '薛宝钗', '王熙凤', '贾母'].map((name, i) => (
                            <motion.span
                              key={name}
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: 0.5 + i * 0.1 }}
                              className="shrink-0 px-2 py-1 rounded-lg bg-white border border-slate-200 text-sm text-slate-700"
                            >
                              {name}
                            </motion.span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Floating badge */}
                    <motion.div
                      animate={{ y: [0, -8, 0] }}
                      transition={{ duration: 3, repeat: Infinity }}
                      className="absolute -top-3 -right-3 flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-teal-400 to-cyan-400 text-white text-sm font-medium shadow-lg"
                    >
                      <Heart size={14} weight="fill" />
                      示例
                    </motion.div>
                  </motion.div>
                </div>
              </motion.section>

              {/* 失败提示 */}
              <AnimatePresence>
                {failedTaskInfo && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mb-8 p-4 rounded-xl bg-rose-50 border border-rose-200"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <WarningCircle size={24} weight="fill" className="text-rose-500" />
                        <div>
                          <h3 className="font-medium text-rose-900">分析失败</h3>
                          <p className="text-sm text-rose-700">
                            「{failedTaskInfo.title}」分析过程中出现错误，请检查文件格式后重新上传
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setFailedTaskInfo(null)}
                        className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-100 rounded-lg transition-colors"
                      >
                        <X size={20} />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Analysis Tasks */}
              <AnimatePresence>
                {analysisTasks.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="mb-12"
                  >
                    <div className="flex items-center gap-2 mb-4">
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
                        <Spinner size={20} weight="duotone" className="text-teal-500" />
                      </motion.div>
                      <h2 className="text-lg font-semibold text-slate-900">正在分析中</h2>
                    </div>

                    <div className="space-y-3">
                      {analysisTasks.map((task, i) => {
                        const status = getStatusInfo(task.status);
                        return (
                          <motion.div
                            key={task.bookId}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.1 }}
                            className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-3">
                                <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm font-medium ${status.bg} ${status.color}`}>
                                  <status.icon size={14} weight="duotone" />
                                  {status.label}
                                </span>
                                <h3 className="font-medium text-slate-900">{task.title}</h3>
                              </div>
                              <div className="flex items-center gap-2">
                                {task.status === 'failed' && (
                                  <>
                                    <label className="flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-teal-600 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition-colors cursor-pointer">
                                      <ArrowClockwise size={16} weight="duotone" />
                                      重试
                                      <input
                                        type="file"
                                        accept=".epub,.txt"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) {
                                            handleRetryUpload(task.bookId, file);
                                          }
                                          e.target.value = ''; // Reset input
                                        }}
                                        className="hidden"
                                      />
                                    </label>
                                    <button
                                      onClick={() => setAnalysisTasks(analysisTasks.filter(t => t.bookId !== task.bookId))}
                                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                                    >
                                      <X size={16} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {task.status !== 'pending' && task.status !== 'failed' && (
                              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mb-2">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${task.progress}%` }}
                                  className="h-full bg-gradient-to-r from-teal-400 to-cyan-500 rounded-full"
                                />
                              </div>
                            )}

                            <p className="text-sm text-slate-500">
                              {task.status === 'analyzing' ? `已分析 ${task.analyzedChapters}/${task.totalChapters} 章` : task.message}
                            </p>

                            {task.status === 'failed' && task.failedAtChapter && (
                              <p className="text-xs text-rose-500 mt-1">
                                已分析 {task.failedAtChapter} 章，重新上传文件可继续分析
                              </p>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>

              {/* Book History - Always show this section */}
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-12"
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
                    <BookOpen size={24} weight="duotone" className="text-teal-500" />
                    已分析的书籍
                  </h2>
                  <span className="text-sm text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                    {bookHistory.length} 本
                  </span>
                </div>

                {bookHistory.length === 0 ? (
                  /* Empty state */
                  <div className="bg-slate-50 rounded-xl p-8 text-center border border-slate-200">
                    <motion.div
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      <BookOpen size={48} weight="duotone" className="mx-auto mb-4 text-slate-300" />
                    </motion.div>
                    <p className="text-slate-500 mb-2">还没有分析任何书籍</p>
                    <p className="text-sm text-slate-400">上传一本电子书开始探索人物关系</p>
                  </div>
                ) : (
                  /* Book cards */
                  <div className={`grid gap-6 ${bookHistory.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
                    {bookHistory.map((book, i) => (
                      <motion.div
                        key={book.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.1 }}
                        whileHover={{ y: -2 }}
                        onClick={() => handleSelectHistoryBook(book.id)}
                        className="bg-white rounded-xl border border-slate-200 cursor-pointer group hover:border-slate-300 hover:shadow-md transition-all"
                      >
                        {/* Content */}
                        <div className="p-4">
                          {/* Header */}
                          <div className="flex items-start gap-3 mb-3">
                            <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center group-hover:bg-teal-50 transition-colors">
                              <BookOpen size={20} weight="duotone" className="text-slate-400 group-hover:text-teal-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-medium text-slate-900 mb-0.5 truncate group-hover:text-teal-700 transition-colors">
                                {book.title}
                              </h3>
                              <span className="text-xs text-slate-400">
                                {book.createdAt ? new Date(book.createdAt).toLocaleDateString('zh-CN') : ''}
                              </span>
                            </div>
                          </div>

                          {/* Stats */}
                          <div className="grid grid-cols-3 gap-2 mb-3">
                            <div className="text-center py-2 rounded-lg bg-slate-50">
                              <div className="text-lg font-bold text-slate-900">
                                {book.characterCount || '--'}
                              </div>
                              <div className="text-xs text-slate-500">人物</div>
                            </div>
                            <div className="text-center py-2 rounded-lg bg-slate-50">
                              <div className="text-lg font-bold text-slate-900">
                                {book.relationCount || '--'}
                              </div>
                              <div className="text-xs text-slate-500">关系</div>
                            </div>
                            <div className="text-center py-2 rounded-lg bg-slate-50">
                              <div className="text-lg font-bold text-slate-900">
                                {book.totalChapters}
                              </div>
                              <div className="text-xs text-slate-500">章节</div>
                            </div>
                          </div>

                          {/* Footer */}
                          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                            <button
                              onClick={(e) => handleDeleteBook(book.id, e)}
                              className="flex items-center gap-1 px-2 py-1 text-xs text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                            >
                              <Trash size={14} />
                              删除
                            </button>
                            <div className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-sm font-medium group-hover:bg-teal-50 group-hover:text-teal-700 transition-colors">
                              查看
                              <ArrowRight size={14} weight="duotone" />
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.section>
            </motion.div>
          ) : (
            <motion.div
              key="graph"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <TimelineSlider
                  currentChapter={currentChapter}
                  totalChapters={bookInfo?.totalChapters || 1}
                  onChapterChange={handleChapterChange}
                />
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <CharacterList
                  characters={characters}
                  selectedCharacter={selectedCharacter}
                  onCharacterClick={(name) => handleSelectCharacter(name)}
                  horizontal={true}
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                    <Network size={20} weight="duotone" className="text-teal-500" />
                    人物关系网络
                  </h3>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-gradient-to-br from-rose-400 to-rose-500" />
                      <span className="text-slate-600">主角</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-gradient-to-br from-cyan-400 to-cyan-500" />
                      <span className="text-slate-600">配角</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-gradient-to-br from-slate-400 to-slate-500" />
                      <span className="text-slate-600">反派</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-500" />
                      <span className="text-slate-600">其他</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl overflow-hidden bg-slate-50 border border-slate-100" style={{ height: '600px' }}>
                  {characters.length > 0 ? (
                    <GraphVisualization
                      characters={characters}
                      relations={relations}
                      selectedCharacter={selectedCharacter}
                      onSelectCharacter={handleSelectCharacter}
                    />
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-400">
                      <div className="text-center">
                        <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 2, repeat: Infinity }}>
                          <Network size={64} weight="duotone" className="mx-auto mb-4 opacity-50" />
                        </motion.div>
                        <p>本章暂无人物数据</p>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>

              <AnimatePresence>
                {selectedCharacter && characterDetail && (
                  <CharacterDetail
                    detail={characterDetail}
                    onClose={() => setCharacterDetail(null)}
                  />
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

export default App;