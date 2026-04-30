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
  Users,
  Heart,
  Confetti
} from '@phosphor-icons/react';
import { Header } from './components/Header';
import FileUpload from './components/FileUpload';
import { GraphVisualization } from './components/GraphVisualization';
import TimelineSlider from './components/TimelineSlider';
import CharacterList from './components/CharacterList';
import { CharacterDetail } from './components/CharacterDetail';
import { useApi, AnalysisTask } from './hooks/useApi';
import type { Character, Relation, BookInfo, CharacterDetail as CharacterDetailType } from './types';

// 示例数据 - 红楼梦人物关系
const DEMO_CHARACTERS: Character[] = [
  { name: '贾宝玉', role: '主角', weight: 950 },
  { name: '林黛玉', role: '主角', weight: 850 },
  { name: '薛宝钗', role: '主角', weight: 800 },
  { name: '王熙凤', role: '配角', weight: 700 },
  { name: '贾母', role: '配角', weight: 600 },
  { name: '贾政', role: '配角', weight: 500 },
  { name: '王夫人', role: '配角', weight: 450 },
  { name: '史湘云', role: '配角', weight: 400 },
  { name: '探春', role: '配角', weight: 350 },
  { name: '迎春', role: '配角', weight: 300 },
  { name: '惜春', role: '配角', weight: 280 },
  { name: '妙玉', role: '配角', weight: 250 },
  { name: '袭人', role: '配角', weight: 220 },
  { name: '晴雯', role: '配角', weight: 200 },
  { name: '紫鹃', role: '配角', weight: 180 },
  { name: '贾琏', role: '配角', weight: 160 },
  { name: '平儿', role: '配角', weight: 140 },
  { name: '刘姥姥', role: '配角', weight: 120 },
];

const DEMO_RELATIONS: Relation[] = [
  { from: '贾宝玉', to: '林黛玉', type: '知己/恋人', strength: 5, chapter: 1 },
  { from: '贾宝玉', to: '薛宝钗', type: '夫妻', strength: 4, chapter: 1 },
  { from: '林黛玉', to: '薛宝钗', type: '姐妹/情敌', strength: 3, chapter: 1 },
  { from: '贾宝玉', to: '王熙凤', type: '堂嫂', strength: 3, chapter: 1 },
  { from: '贾宝玉', to: '贾母', type: '祖孙', strength: 5, chapter: 1 },
  { from: '贾宝玉', to: '贾政', type: '父子', strength: 4, chapter: 1 },
  { from: '贾宝玉', to: '王夫人', type: '母子', strength: 4, chapter: 1 },
  { from: '贾宝玉', to: '袭人', type: '主仆', strength: 4, chapter: 1 },
  { from: '贾宝玉', to: '晴雯', type: '主仆', strength: 3, chapter: 1 },
  { from: '林黛玉', to: '贾母', type: '祖孙', strength: 4, chapter: 1 },
  { from: '林黛玉', to: '紫鹃', type: '主仆', strength: 4, chapter: 1 },
  { from: '王熙凤', to: '贾琏', type: '夫妻', strength: 4, chapter: 1 },
  { from: '王熙凤', to: '平儿', type: '主仆', strength: 3, chapter: 1 },
  { from: '王熙凤', to: '贾母', type: '祖孙', strength: 3, chapter: 1 },
  { from: '贾母', to: '史湘云', type: '祖孙', strength: 3, chapter: 1 },
  { from: '贾宝玉', to: '史湘云', type: '兄妹', strength: 3, chapter: 1 },
  { from: '贾宝玉', to: '探春', type: '兄妹', strength: 3, chapter: 1 },
  { from: '贾宝玉', to: '迎春', type: '兄妹', strength: 2, chapter: 1 },
  { from: '贾宝玉', to: '惜春', type: '兄妹', strength: 2, chapter: 1 },
  { from: '探春', to: '王夫人', type: '母女', strength: 3, chapter: 1 },
  { from: '妙玉', to: '贾宝玉', type: '知己', strength: 2, chapter: 1 },
  { from: '刘姥姥', to: '王熙凤', type: '远亲', strength: 2, chapter: 1 },
];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 80, damping: 20 }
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
                            <span className="px-2 py-1 rounded-lg bg-rose-100 text-rose-700">18 人物</span>
                            <span className="px-2 py-1 rounded-lg bg-teal-100 text-teal-700">23 关系</span>
                          </div>
                        </div>
                      </div>

                      {/* Demo graph */}
                      <div className="h-[400px] relative bg-gradient-to-br from-slate-50 to-teal-50/30">
                        <GraphVisualization
                          characters={DEMO_CHARACTERS}
                          relations={DEMO_RELATIONS}
                          selectedCharacter={null}
                          onSelectCharacter={() => {}}
                          isDemo={true}
                        />
                        {/* Overlay hint */}
                        <div className="absolute bottom-4 left-4 right-4 text-center">
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.8 }}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/90 backdrop-blur-sm shadow-sm text-sm text-slate-600"
                          >
                            <Confetti size={16} weight="duotone" className="text-teal-500" />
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

                    {/* Floating badges */}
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
                              {task.status === 'failed' && (
                                <button
                                  onClick={() => setAnalysisTasks(analysisTasks.filter(t => t.bookId !== task.bookId))}
                                  className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                                >
                                  <X size={16} />
                                </button>
                              )}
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
                          </motion.div>
                        );
                      })}
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>

              {/* Book History - Rich layout even for single book */}
              <AnimatePresence>
                {bookHistory.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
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

                    {/* Rich card layout */}
                    <div className={`grid gap-6 ${bookHistory.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
                      {bookHistory.map((book, i) => (
                        <motion.div
                          key={book.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.1 }}
                          whileHover={{ y: -4 }}
                          onClick={() => handleSelectHistoryBook(book.id)}
                          className="bg-white rounded-2xl shadow-sm border border-slate-200 cursor-pointer group overflow-hidden hover:shadow-lg hover:border-teal-200 transition-all"
                        >
                          {/* Book cover gradient */}
                          <div className="h-24 bg-gradient-to-br from-teal-400 via-cyan-400 to-emerald-400 relative">
                            <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=\"60\" height=\"60\" viewBox=\"0 0 60 60\" xmlns=\"http://www.w3.org/2000/svg\"%3E%3Cg fill=\"none\" fill-rule=\"evenodd\"%3E%3Cg fill=\"%23ffffff\" fill-opacity=\"0.1\"%3E%3Cpath d=\"M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30" />
                            <motion.div
                              whileHover={{ scale: 1.1 }}
                              className="absolute right-4 top-4 w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center"
                            >
                              <BookOpen size={28} weight="duotone" className="text-white" />
                            </motion.div>
                          </div>

                          {/* Content */}
                          <div className="p-5">
                            <h3 className="font-semibold text-lg text-slate-900 mb-2 group-hover:text-teal-700 transition-colors">
                              {book.title}
                            </h3>

                            <div className="flex items-center gap-4 mb-4">
                              <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                <Users size={16} weight="duotone" className="text-teal-500" />
                                <span>{book.characterCount || '--'} 人物</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                <Network size={16} weight="duotone" className="text-teal-500" />
                                <span>{book.relationCount || '--'} 关系</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                <BookOpen size={16} weight="duotone" className="text-teal-500" />
                                <span>{book.totalChapters} 章</span>
                              </div>
                            </div>

                            {/* Stats bars */}
                            <div className="space-y-2 mb-4">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-500 w-16">人物密度</span>
                                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: '70%' }}
                                    transition={{ delay: i * 0.1 + 0.2 }}
                                    className="h-full bg-gradient-to-r from-teal-400 to-cyan-400 rounded-full"
                                  />
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-500 w-16">关系复杂度</span>
                                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: '85%' }}
                                    transition={{ delay: i * 0.1 + 0.3 }}
                                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Footer */}
                            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                              <span className="text-xs text-slate-400">
                                {book.createdAt ? new Date(book.createdAt).toLocaleDateString('zh-CN') : ''}
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={(e) => handleDeleteBook(book.id, e)}
                                  className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                >
                                  <Trash size={16} />
                                </button>
                                <div className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 text-sm font-medium group-hover:bg-teal-100 transition-colors">
                                  查看图谱
                                  <ArrowRight size={14} weight="duotone" />
                                </div>
                              </div>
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