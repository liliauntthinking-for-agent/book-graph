import { useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Brain,
  ChartNetwork,
  Clock,
  Spinner,
  Trash,
  X,
  Upload,
  MagnifyingGlass,
  FileText,
  Hammer,
  CheckCircle,
  WarningCircle
} from '@phosphor-icons/react';
import { Header } from './components/Header';
import FileUpload from './components/FileUpload';
import { GraphVisualization } from './components/GraphVisualization';
import TimelineSlider from './components/TimelineSlider';
import CharacterList from './components/CharacterList';
import { CharacterDetail } from './components/CharacterDetail';
import { useApi, AnalysisTask } from './hooks/useApi';
import type { Character, Relation, BookInfo, CharacterDetail as CharacterDetailType } from './types';

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 100, damping: 20 }
  }
};

const slideVariants = {
  hidden: { opacity: 0, x: -30 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { type: "spring", stiffness: 120, damping: 25 }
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

  useEffect(() => {
    const pollTasks = async () => {
      try {
        const tasks = await getTasks();
        setAnalysisTasks(tasks);

        for (const task of tasks) {
          if (task.status === 'completed') {
            const books = await getBooks();
            setBookHistory(books);
          }
        }
      } catch (err) {
        console.error('轮询任务失败:', err);
      }
    };

    pollIntervalRef.current = setInterval(pollTasks, 3000);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [getTasks, getBooks]);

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
        return {
          color: 'text-slate-500',
          bg: 'bg-slate-100',
          icon: Clock,
          label: '等待中'
        };
      case 'parsing':
        return {
          color: 'text-cyan-600',
          bg: 'bg-cyan-50',
          icon: FileText,
          label: '解析中'
        };
      case 'analyzing':
        return {
          color: 'text-amber-600',
          bg: 'bg-amber-50',
          icon: MagnifyingGlass,
          label: '分析中'
        };
      case 'building':
        return {
          color: 'text-teal-600',
          bg: 'bg-teal-50',
          icon: Hammer,
          label: '构建中'
        };
      case 'completed':
        return {
          color: 'text-emerald-600',
          bg: 'bg-emerald-50',
          icon: CheckCircle,
          label: '已完成'
        };
      case 'failed':
        return {
          color: 'text-rose-600',
          bg: 'bg-rose-50',
          icon: WarningCircle,
          label: '失败'
        };
      default:
        return {
          color: 'text-slate-500',
          bg: 'bg-slate-100',
          icon: Spinner,
          label: status
        };
    }
  };

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-slate-50 via-white to-teal-50/30">
      <Header
        bookTitle={bookInfo?.title || null}
        onUploadNew={() => {
          setView('upload');
          setBookInfo(null);
          setCharacters([]);
          setRelations([]);
          setSelectedCharacter(null);
          setCharacterDetail(null);
        }}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AnimatePresence mode="wait">
          {view === 'upload' ? (
            <motion.div
              key="upload"
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, y: -20 }}
              variants={containerVariants}
              className="py-12"
            >
              {/* Hero Section - Asymmetric Layout */}
              <motion.div
                variants={itemVariants}
                className="grid grid-cols-1 lg:grid-cols-5 gap-12 mb-16"
              >
                {/* Left: Content */}
                <div className="lg:col-span-3 space-y-6">
                  <div className="inline-flex items-center px-4 py-2 rounded-full bg-teal-50 border border-teal-100">
                    <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                    <span className="ml-2 text-sm font-medium text-teal-700">智能分析引擎</span>
                  </div>

                  <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-none text-slate-900">
                    探索书中<br />
                    <span className="text-teal-600">人物世界</span>
                  </h2>

                  <p className="text-lg text-slate-600 leading-relaxed max-w-lg">
                    上传 EPUB 或 TXT 格式的电子书，AI 将自动分析人物关系，
                    生成交互式人物关系图谱，让复杂的人物网络一目了然。
                  </p>

                  <div className="flex items-center gap-4 pt-4">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <Upload size={20} weight="duotone" className="text-teal-500" />
                      <span>支持 EPUB / TXT</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <Brain size={20} weight="duotone" className="text-teal-500" />
                      <span>AI 智能分析</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <ChartNetwork size={20} weight="duotone" className="text-teal-500" />
                      <span>可视化图谱</span>
                    </div>
                  </div>
                </div>

                {/* Right: Visual */}
                <motion.div
                  variants={itemVariants}
                  className="lg:col-span-2 relative"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-teal-100/40 to-cyan-100/40 rounded-[2.5rem] blur-3xl" />
                  <div className="relative glass rounded-[2.5rem] p-8 min-h-[280px] flex items-center justify-center">
                    <motion.div
                      animate={{ y: [0, -15, 0] }}
                      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                      className="relative"
                    >
                      <div className="w-24 h-24 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-teal-200/50">
                        <BookOpen size={48} weight="duotone" className="text-white" />
                      </div>
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                        className="absolute -inset-6"
                      >
                        <div className="absolute top-0 left-1/2 w-3 h-3 rounded-full bg-teal-300" />
                        <div className="absolute bottom-0 left-1/2 w-3 h-3 rounded-full bg-cyan-300" />
                        <div className="absolute left-0 top-1/2 w-3 h-3 rounded-full bg-emerald-300" />
                        <div className="absolute right-0 top-1/2 w-3 h-3 rounded-full bg-teal-400" />
                      </motion.div>
                    </motion.div>
                  </div>
                </motion.div>
              </motion.div>

              <motion.div variants={itemVariants}>
                <FileUpload onUploadSuccess={handleUploadSuccess} />
              </motion.div>

              {error && (
                <motion.div
                  variants={itemVariants}
                  className="mt-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 max-w-2xl mx-auto flex items-center gap-3"
                >
                  <WarningCircle size={24} weight="fill" />
                  <span>{error}</span>
                </motion.div>
              )}

              {/* Analysis Tasks */}
              <AnimatePresence>
                {analysisTasks.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="mt-8 max-w-2xl mx-auto"
                  >
                    <div className="flex items-center gap-2 mb-4">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      >
                        <Spinner size={20} weight="duotone" className="text-teal-500" />
                      </motion.div>
                      <h3 className="text-lg font-semibold text-slate-800">正在分析中</h3>
                    </div>

                    <div className="space-y-3">
                      {analysisTasks.map((task, index) => {
                        const statusInfo = getStatusInfo(task.status);
                        return (
                          <motion.div
                            key={task.bookId}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className="glass rounded-xl p-4"
                          >
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-3">
                                <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium ${statusInfo.bg} ${statusInfo.color}`}>
                                  <statusInfo.icon size={16} weight="duotone" />
                                  {statusInfo.label}
                                </span>
                                <h4 className="font-medium text-slate-900">{task.title}</h4>
                              </div>
                              {task.status === 'failed' && (
                                <button
                                  onClick={() => setAnalysisTasks(analysisTasks.filter(t => t.bookId !== task.bookId))}
                                  className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                                >
                                  <X size={18} />
                                </button>
                              )}
                            </div>

                            {task.status !== 'pending' && task.status !== 'failed' && (
                              <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${task.progress}%` }}
                                  transition={{ duration: 0.5, ease: "easeOut" }}
                                  className="h-full bg-gradient-to-r from-teal-400 to-cyan-500 rounded-full"
                                />
                              </div>
                            )}

                            <p className="text-sm text-slate-500 mt-2">
                              {task.status === 'analyzing'
                                ? `已分析 ${task.analyzedChapters}/${task.totalChapters} 章`
                                : task.status === 'failed'
                                  ? task.error
                                  : task.message}
                            </p>
                          </motion.div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Book History */}
              <AnimatePresence>
                {bookHistory.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="mt-8 max-w-2xl mx-auto"
                  >
                    <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                      <BookOpen size={20} weight="duotone" className="text-teal-500" />
                      已分析的书籍
                    </h3>

                    <div className="space-y-2">
                      {bookHistory.map((book, index) => (
                        <motion.div
                          key={book.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.08 }}
                          whileHover={{ scale: 1.02, x: 4 }}
                          onClick={() => handleSelectHistoryBook(book.id)}
                          className="glass rounded-xl p-4 cursor-pointer group"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
                                <BookOpen size={20} weight="duotone" className="text-white" />
                              </div>
                              <div>
                                <h4 className="font-medium text-slate-900">{book.title}</h4>
                                <p className="text-sm text-slate-500">
                                  {book.totalChapters} 章 · {book.createdAt ? new Date(book.createdAt).toLocaleDateString('zh-CN') : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={(e) => handleDeleteBook(book.id, e)}
                                className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                title="删除"
                              >
                                <Trash size={18} />
                              </button>
                              <ArrowRight size={18} weight="duotone" className="text-slate-400 group-hover:text-teal-500 transition-colors" />
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Features - Bento Grid (Asymmetric) */}
              <motion.div
                variants={containerVariants}
                className="mt-16 grid grid-cols-1 md:grid-cols-6 gap-4 max-w-4xl mx-auto"
              >
                {/* Main feature - wider */}
                <motion.div
                  variants={itemVariants}
                  whileHover={{ y: -4 }}
                  className="md:col-span-4 glass rounded-[2rem] p-8 group"
                >
                  <div className="flex items-start gap-6">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-teal-200/40">
                      <Upload size={28} weight="duotone" className="text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-slate-900 mb-2">1. 上传书籍</h3>
                      <p className="text-slate-600">拖放或点击上传，支持 EPUB 和 TXT 格式电子书</p>
                    </div>
                  </div>
                </motion.div>

                {/* Secondary - narrower */}
                <motion.div
                  variants={itemVariants}
                  whileHover={{ y: -4 }}
                  className="md:col-span-2 glass rounded-[2rem] p-6"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center mb-4 shadow-lg shadow-amber-200/40">
                    <Brain size={24} weight="duotone" className="text-white" />
                  </div>
                  <h3 className="font-semibold text-slate-900 mb-1">2. AI 分析</h3>
                  <p className="text-sm text-slate-600">后台逐章提取人物关系</p>
                </motion.div>

                {/* Third row */}
                <motion.div
                  variants={itemVariants}
                  whileHover={{ y: -4 }}
                  className="md:col-span-2 glass rounded-[2rem] p-6"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center mb-4 shadow-lg shadow-emerald-200/40">
                    <ChartNetwork size={24} weight="duotone" className="text-white" />
                  </div>
                  <h3 className="font-semibold text-slate-900 mb-1">3. 可视化</h3>
                  <p className="text-sm text-slate-600">交互式关系图谱</p>
                </motion.div>

                {/* Wide stat card */}
                <motion.div
                  variants={itemVariants}
                  whileHover={{ y: -4 }}
                  className="md:col-span-4 glass rounded-[2rem] p-6 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm text-slate-500 mb-1">已分析书籍</p>
                    <p className="text-4xl font-bold text-slate-900">{bookHistory.length}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm text-slate-500">人物总数</p>
                      <p className="text-2xl font-bold text-teal-600">--</p>
                    </div>
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
                      <CheckCircle size={24} weight="duotone" className="text-white" />
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            </motion.div>
          ) : (
            <motion.div
              key="graph"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              <motion.div variants={slideVariants} initial="hidden" animate="visible">
                <TimelineSlider
                  currentChapter={currentChapter}
                  totalChapters={bookInfo?.totalChapters || 1}
                  onChapterChange={handleChapterChange}
                />
              </motion.div>

              <motion.div variants={slideVariants} initial="hidden" animate="visible" transition={{ delay: 0.1 }}>
                <CharacterList
                  characters={characters}
                  selectedCharacter={selectedCharacter}
                  onCharacterClick={(name) => handleSelectCharacter(name)}
                  horizontal={true}
                />
              </motion.div>

              <motion.div
                variants={slideVariants}
                initial="hidden"
                animate="visible"
                transition={{ delay: 0.2 }}
                className="glass rounded-[2rem] shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)] p-6"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                    <ChartNetwork size={20} weight="duotone" className="text-teal-500" />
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

                <div className="rounded-xl overflow-hidden bg-slate-50/50 border border-slate-100" style={{ height: '600px' }}>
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
                        <motion.div
                          animate={{ scale: [1, 1.1, 1] }}
                          transition={{ duration: 2, repeat: Infinity }}
                        >
                          <ChartNetwork size={64} weight="duotone" className="mx-auto mb-4 opacity-50" />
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