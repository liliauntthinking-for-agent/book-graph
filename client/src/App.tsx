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
const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 80, damping: 20 }
  }
};

const stagger = {
  visible: {
    transition: { staggerChildren: 0.1 }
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
    <div className="min-h-[100dvh] bg-slate-50">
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
              exit={{ opacity: 0 }}
              variants={stagger}
            >
              {/* Hero Section - Large background with centered content */}
              <motion.section
                variants={fadeUp}
                className="relative min-h-[70vh] flex flex-col items-center justify-center text-center px-4 -mt-8"
              >
                {/* Background gradient blobs */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <motion.div
                    animate={{
                      scale: [1, 1.2, 1],
                      x: [0, 30, 0],
                      y: [0, -20, 0]
                    }}
                    transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute top-1/4 -left-1/4 w-[600px] h-[600px] rounded-full bg-gradient-to-br from-teal-100/40 to-cyan-100/30 blur-3xl"
                  />
                  <motion.div
                    animate={{
                      scale: [1.1, 1, 1.1],
                      x: [0, -40, 0],
                      y: [0, 30, 0]
                    }}
                    transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute top-1/3 -right-1/4 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-emerald-100/30 to-teal-100/20 blur-3xl"
                  />
                  <motion.div
                    animate={{
                      scale: [1, 1.3, 1],
                    }}
                    transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute bottom-0 left-1/3 w-[400px] h-[400px] rounded-full bg-gradient-to-br from-cyan-100/20 to-teal-50/10 blur-3xl"
                  />
                </div>

                {/* Badge */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="relative z-10 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 backdrop-blur-sm border border-teal-100 shadow-sm mb-6"
                >
                  <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                  <span className="text-sm font-medium text-teal-700">AI 智能分析引擎</span>
                </motion.div>

                {/* Main heading */}
                <motion.h1
                  variants={fadeUp}
                  className="relative z-10 text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight text-slate-900 mb-4"
                >
                  探索书中
                  <motion.span
                    animate={{ opacity: [1, 0.8, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="text-teal-600 ml-2"
                  >
                    人物世界
                  </motion.span>
                </motion.h1>

                {/* Subtitle */}
                <motion.p
                  variants={fadeUp}
                  className="relative z-10 text-lg md:text-xl text-slate-600 max-w-2xl mb-8 leading-relaxed"
                >
                  上传电子书，AI 自动分析人物关系，生成可视化图谱。
                  用时间轴探索人物网络的演进过程。
                </motion.p>

                {/* Feature tags */}
                <motion.div
                  variants={fadeUp}
                  className="relative z-10 flex flex-wrap items-center justify-center gap-4 mb-12"
                >
                  {[
                    { icon: Upload, text: 'EPUB / TXT' },
                    { icon: Brain, text: 'AI 分析' },
                    { icon: Network, text: '关系图谱' },
                  ].map((item, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.4 + i * 0.1 }}
                      className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/60 backdrop-blur-sm border border-slate-200/50"
                    >
                      <item.icon size={18} weight="duotone" className="text-teal-500" />
                      <span className="text-sm text-slate-600">{item.text}</span>
                    </motion.div>
                  ))}
                </motion.div>

                {/* Upload card - floating */}
                <motion.div
                  variants={fadeUp}
                  className="relative z-10 w-full max-w-xl"
                >
                  <FileUpload onUploadSuccess={handleUploadSuccess} />
                </motion.div>

                {error && (
                  <motion.div
                    variants={fadeUp}
                    className="relative z-10 mt-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 max-w-xl flex items-center gap-3"
                  >
                    <WarningCircle size={24} weight="fill" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </motion.section>

              {/* Analysis Tasks */}
              <AnimatePresence>
                {analysisTasks.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -30 }}
                    className="max-w-xl mx-auto mt-12"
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
                            className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm"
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
                  </motion.section>
                )}
              </AnimatePresence>

              {/* Book History */}
              <AnimatePresence>
                {bookHistory.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -30 }}
                    className="max-w-xl mx-auto mt-12"
                  >
                    <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                      <BookOpen size={20} weight="duotone" className="text-teal-500" />
                      已分析的书籍
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {bookHistory.map((book, index) => (
                        <motion.div
                          key={book.id}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: index * 0.08 }}
                          whileHover={{ scale: 1.02, y: -2 }}
                          onClick={() => handleSelectHistoryBook(book.id)}
                          className="bg-white rounded-xl p-4 cursor-pointer group border border-slate-200 shadow-sm hover:shadow-md hover:border-teal-200 transition-all"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
                                <BookOpen size={20} weight="duotone" className="text-white" />
                              </div>
                              <div>
                                <h4 className="font-medium text-slate-900 text-sm">{book.title}</h4>
                                <p className="text-xs text-slate-500">
                                  {book.totalChapters} 章
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={(e) => handleDeleteBook(book.id, e)}
                                className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                title="删除"
                              >
                                <Trash size={16} />
                              </button>
                              <ArrowRight size={16} weight="duotone" className="text-slate-400 group-hover:text-teal-500 transition-colors" />
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>
            </motion.div>
          ) : (
            <motion.div
              key="graph"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <TimelineSlider
                  currentChapter={currentChapter}
                  totalChapters={bookInfo?.totalChapters || 1}
                  onChapterChange={handleChapterChange}
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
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
                        <motion.div
                          animate={{ scale: [1, 1.1, 1] }}
                          transition={{ duration: 2, repeat: Infinity }}
                        >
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