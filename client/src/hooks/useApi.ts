import { useState, useCallback } from 'react';

const API_BASE = '/api';

export interface AnalysisTask {
  bookId: string;
  title: string;
  status: 'pending' | 'parsing' | 'analyzing' | 'building' | 'completed' | 'failed';
  progress: number;
  message: string;
  totalChapters: number;
  analyzedChapters: number;
  createdAt: string;
  error?: string;
  failedAtChapter?: number; // 失败时的章节索引
}

export function useApi() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadFile = useCallback(async (file: File): Promise<any> => {
    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || '上传失败');
      }

      return await response.json();
    } catch (err) {
      const message = err instanceof Error ? err.message : '上传失败';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const getTasks = useCallback(async (): Promise<AnalysisTask[]> => {
    const response = await fetch(`${API_BASE}/tasks`);
    if (!response.ok) throw new Error('获取任务列表失败');
    return await response.json();
  }, []);

  const getTask = useCallback(async (taskId: string): Promise<AnalysisTask> => {
    const response = await fetch(`${API_BASE}/tasks/${taskId}`);
    if (!response.ok) throw new Error('获取任务状态失败');
    return await response.json();
  }, []);

  const getBooks = useCallback(async (): Promise<any[]> => {
    const response = await fetch(`${API_BASE}/books`);
    if (!response.ok) throw new Error('获取书籍列表失败');
    return await response.json();
  }, []);

  const getBook = useCallback(async (bookId: string): Promise<any> => {
    const response = await fetch(`${API_BASE}/books/${bookId}`);
    if (!response.ok) throw new Error('获取书籍信息失败');
    return await response.json();
  }, []);

  const getGraphData = useCallback(async (bookId: string, chapterIndex: number): Promise<any> => {
    const response = await fetch(`${API_BASE}/books/${bookId}/graph?chapter=${chapterIndex}`);
    if (!response.ok) throw new Error('获取图谱数据失败');
    return await response.json();
  }, []);

  const getCharacterDetail = useCallback(async (bookId: string, characterName: string): Promise<any> => {
    const response = await fetch(`${API_BASE}/books/${bookId}/characters/${encodeURIComponent(characterName)}`);
    if (!response.ok) throw new Error('获取人物详情失败');
    return await response.json();
  }, []);

  const deleteBook = useCallback(async (bookId: string): Promise<void> => {
    const response = await fetch(`${API_BASE}/books/${bookId}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('删除书籍失败');
  }, []);

  return {
    loading,
    error,
    uploadFile,
    getTasks,
    getTask,
    getBooks,
    getBook,
    getGraphData,
    getCharacterDetail,
    deleteBook,
  };
}
