import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { Header } from './components/Header';
import FileUpload from './components/FileUpload';
import { GraphVisualization } from './components/GraphVisualization';
import TimelineSlider from './components/TimelineSlider';
import CharacterList from './components/CharacterList';
import { CharacterDetail } from './components/CharacterDetail';
import { useApi, AnalysisTask } from './hooks/useApi';
import type { Character, Relation, BookInfo, CharacterDetail as CharacterDetailType } from './types';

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
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // 加载历史书籍和分析任务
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
    const pollTasks = async () => {
      try {
        const tasks = await getTasks();
        setAnalysisTasks(tasks);

        // 检查是否有任务刚完成，刷新书籍列表
        for (const task of tasks) {
          if (task.status === 'completed') {
            const books = await getBooks();
            setBookHistory(books);
            // 从任务列表中移除已完成的任务（后端已处理）
          }
        }
      } catch (err) {
        console.error('轮询任务失败:', err);
      }
    };

    // 每3秒轮询一次
    pollIntervalRef.current = setInterval(pollTasks, 3000);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [getTasks, getBooks]);

  // 删除书籍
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

  // 选择历史书籍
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

  // 处理文件上传成功（上传后立即返回，不等待分析完成）
  const handleUploadSuccess = useCallback(async (bookId: string) => {
    // 刷新任务列表，显示新上传的任务
    const tasks = await getTasks();
    setAnalysisTasks(tasks);
  }, [getTasks]);

  // 处理章节切换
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

  // 处理人物选择
  const handleSelectCharacter = useCallback(async (name: string | null) => {
    setSelectedCharacter(name);
    if (!name || !bookInfo) {
      setCharacterDetail(null);
      return;
    }
    try {
      const res = await fetch(`/api/books/${bookInfo.id}/characters/${encodeURIComponent(name)}`);
      if (res.ok) {
        setCharacterDetail(await res.json());
      }
    } catch (err) {
      console.error('获取人物详情失败:', err);
    }
  }, [bookInfo]);

  // 计算孤立人物（没有关系连接的人物）
  const isolatedCharacters = useMemo(() => {
    if (characters.length === 0 || relations.length === 0) return [];

    // 收集所有出现在关系中的人物名
    const connectedNames = new Set<string>();
    relations.forEach(r => {
      connectedNames.add(r.from);
      connectedNames.add(r.to);
    });

    // 找出不在关系中的人物
    return characters.filter(c => !connectedNames.has(c.name));
  }, [characters, relations]);

  // 获取状态对应的颜色和图标
  const getStatusInfo = (status: AnalysisTask['status']) => {
    switch (status) {
      case 'pending':
        return { color: 'text-gray-500', bg: 'bg-gray-100', icon: '⏳' };
      case 'parsing':
        return { color: 'text-blue-500', bg: 'bg-blue-100', icon: '📄' };
      case 'analyzing':
        return { color: 'text-yellow-500', bg: 'bg-yellow-100', icon: '🔍' };
      case 'building':
        return { color: 'text-purple-500', bg: 'bg-purple-100', icon: '🏗️' };
      case 'completed':
        return { color: 'text-green-500', bg: 'bg-green-100', icon: '✅' };
      case 'failed':
        return { color: 'text-red-500', bg: 'bg-red-100', icon: '❌' };
      default:
        return { color: 'text-gray-500', bg: 'bg-gray-100', icon: '?' };
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-primary-50">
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
        {view === 'upload' ? (
          <div className="py-12">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                探索书中的人物世界
              </h2>
              <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                上传 EPUB 或 TXT 格式的电子书，AI 将自动分析人物关系，
                生成交互式人物关系图谱
              </p>
            </div>

            <FileUpload onUploadSuccess={handleUploadSuccess} />

            {error && (
              <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-center max-w-2xl mx-auto">
                {error}
              </div>
            )}

            {/* 分析中的任务列表 */}
            {analysisTasks.length > 0 && (
              <div className="mt-8 max-w-2xl mx-auto">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                  <span className="animate-pulse mr-2">🔄</span>
                  正在分析中
                </h3>
                <div className="space-y-3">
                  {analysisTasks.map((task) => {
                    const statusInfo = getStatusInfo(task.status);
                    return (
                      <div
                        key={task.bookId}
                        className="bg-white rounded-lg p-4 shadow-sm border border-gray-100"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded text-sm ${statusInfo.bg} ${statusInfo.color}`}>
                              {statusInfo.icon} {task.status === 'analyzing' ? '分析中' : task.message}
                            </span>
                            <h4 className="font-medium text-gray-900">{task.title}</h4>
                          </div>
                          {task.status === 'failed' && (
                            <button
                              onClick={() => setAnalysisTasks(analysisTasks.filter(t => t.bookId !== task.bookId))}
                              className="p-1 text-gray-400 hover:text-red-500"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          )}
                        </div>
                        {task.status !== 'pending' && task.status !== 'failed' && (
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full transition-all duration-300 ${
                                task.status === 'failed' ? 'bg-red-500' : 'bg-primary-500'
                              }`}
                              style={{ width: `${task.progress}%` }}
                            ></div>
                          </div>
                        )}
                        <p className="text-sm text-gray-500 mt-1">
                          {task.status === 'analyzing'
                            ? `已分析 ${task.analyzedChapters}/${task.totalChapters} 章`
                            : task.status === 'failed'
                              ? task.error
                              : task.message}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 已完成的书籍列表 */}
            {bookHistory.length > 0 && (
              <div className="mt-8 max-w-2xl mx-auto">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">已分析的书籍</h3>
                <div className="space-y-3">
                  {bookHistory.map((book) => (
                    <div
                      key={book.id}
                      onClick={() => handleSelectHistoryBook(book.id)}
                      className="bg-white rounded-lg p-4 shadow-sm border border-gray-100 cursor-pointer hover:border-primary-300 hover:shadow-md transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-medium text-gray-900">{book.title}</h4>
                          <p className="text-sm text-gray-500">
                            {book.totalChapters} 章 · {book.createdAt ? new Date(book.createdAt).toLocaleDateString('zh-CN') : ''}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={(e) => handleDeleteBook(book.id, e)}
                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="删除"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              <div className="bg-white rounded-xl p-6 shadow-md border border-gray-100 text-center">
                <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">1. 上传书籍</h3>
                <p className="text-sm text-gray-500">支持 EPUB 和 TXT 格式</p>
              </div>

              <div className="bg-white rounded-xl p-6 shadow-md border border-gray-100 text-center">
                <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">2. AI 分析</h3>
                <p className="text-sm text-gray-500">后台逐章提取人物和关系</p>
              </div>

              <div className="bg-white rounded-xl p-6 shadow-md border border-gray-100 text-center">
                <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                  </svg>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">3. 可视化</h3>
                <p className="text-sm text-gray-500">交互式人物关系图谱</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* 时间轴 */}
            <TimelineSlider
              currentChapter={currentChapter}
              totalChapters={bookInfo?.totalChapters || 1}
              onChapterChange={handleChapterChange}
            />

            {/* 主内容区 */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* 左侧：人物列表 */}
              <div className="lg:col-span-1 space-y-6">
                <CharacterList
                  characters={characters}
                  selectedCharacter={selectedCharacter}
                  onCharacterClick={(name) => handleSelectCharacter(name)}
                />

                <CharacterDetail
                  detail={characterDetail}
                  onClose={() => {
                    setSelectedCharacter(null);
                    setCharacterDetail(null);
                  }}
                />
              </div>

              {/* 右侧：图谱 */}
              <div className="lg:col-span-3">
                <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6" style={{ minHeight: '600px' }}>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-gray-900 flex items-center">
                      <svg className="w-5 h-5 mr-2 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                      </svg>
                      人物关系网络
                    </h3>
                    <div className="flex items-center space-x-4 text-sm">
                      <div className="flex items-center space-x-1">
                        <span className="w-3 h-3 rounded-full bg-red-500"></span>
                        <span className="text-gray-600">主角</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <span className="w-3 h-3 rounded-full bg-blue-500"></span>
                        <span className="text-gray-600">配角</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <span className="w-3 h-3 rounded-full bg-purple-500"></span>
                        <span className="text-gray-600">反派</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <span className="w-3 h-3 rounded-full bg-green-500"></span>
                        <span className="text-gray-600">其他</span>
                      </div>
                    </div>
                  </div>

                  <div className="border border-gray-100 rounded-lg overflow-hidden" style={{ height: '520px' }}>
                    {characters.length > 0 ? (
                      <GraphVisualization
                        characters={characters}
                        relations={relations}
                        selectedCharacter={selectedCharacter}
                        onSelectCharacter={handleSelectCharacter}
                      />
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-400">
                        <div className="text-center">
                          <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                          </svg>
                          <p>本章暂无人物数据</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 孤立人物提示 */}
                  {isolatedCharacters.length > 0 && (
                    <div className="mt-3 px-4 py-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div className="flex items-start space-x-2">
                        <svg className="w-5 h-5 text-yellow-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <div>
                          <p className="text-sm font-medium text-yellow-800">
                            发现 {isolatedCharacters.length} 个孤立人物（暂无关系连接）
                          </p>
                          <p className="text-xs text-yellow-700 mt-1">
                            {isolatedCharacters.slice(0, 5).map(c => c.name).join('、')}
                            {isolatedCharacters.length > 5 && ` 等 ${isolatedCharacters.length} 人`}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;