import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { UploadSimple, CloudArrowUp, CheckCircle, Info } from '@phosphor-icons/react';

interface FileUploadProps {
  onUploadSuccess: (bookId: string) => void;
}

function FileUpload({ onUploadSuccess }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
  }, []);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  }, []);

  const handleFile = async (file: File) => {
    const allowedTypes = ['.epub', '.txt'];
    const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!allowedTypes.includes(fileExt)) {
      setError('只支持 EPUB 和 TXT 格式的文件');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('文件大小不能超过 50MB');
      return;
    }

    setIsUploading(true);
    setUploadMessage('正在上传...');
    setError(null);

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
        setUploadMessage('上传成功！已开始后台分析');
        onUploadSuccess(data.bookId);

        setTimeout(() => {
          setUploadMessage('');
          setIsUploading(false);
        }, 3000);
      } else {
        throw new Error('上传失败');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '上传过程中发生错误');
      setIsUploading(false);
      setUploadMessage('');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 100, damping: 20 }}
      className="glass rounded-[2rem] shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)] p-8 max-w-2xl mx-auto"
    >
      <motion.div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        whileHover={{ scale: 1.01 }}
        animate={isDragging ? { scale: 1.02 } : {}}
        className={`
          relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-200
          ${isDragging
            ? 'border-teal-400 bg-teal-50/50'
            : 'border-slate-200 hover:border-teal-300 bg-slate-50/30'
          }
          ${isUploading ? 'pointer-events-none' : ''}
        `}
      >
        <motion.div
          animate={isDragging ? { y: -10, scale: 1.1 } : { y: 0, scale: 1 }}
          className="mb-6"
        >
          <motion.div
            animate={isUploading ? { rotate: 360 } : {}}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          >
            {isUploading ? (
              <CloudArrowUp size={64} weight="duotone" className={`mx-auto ${isDragging ? 'text-teal-500' : 'text-teal-400'}`} />
            ) : (
              <UploadSimple size={64} weight="duotone" className={`mx-auto ${isDragging ? 'text-teal-500' : 'text-slate-400'}`} />
            )}
          </motion.div>
        </motion.div>

        <div className="space-y-2">
          <h3 className="text-xl font-semibold text-slate-800">
            {isUploading ? uploadMessage : '拖放文件到此处'}
          </h3>
          {!isUploading && (
            <>
              <p className="text-slate-600">或者点击选择文件</p>
              <p className="text-sm text-slate-400">支持 EPUB、TXT 格式，最大 50MB</p>
            </>
          )}
        </div>

        {!isUploading && (
          <input
            type="file"
            accept=".epub,.txt"
            onChange={handleFileInput}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        )}
      </motion.div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-3"
        >
          <Info size={20} weight="fill" className="text-rose-500" />
          <span className="text-rose-700">{error}</span>
        </motion.div>
      )}

      {/* Features list */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="mt-8 grid grid-cols-2 gap-3"
      >
        {[
          '自动识别章节结构',
          '提取人物关系网络',
          '后台异步分析',
          '可视化时间轴演进'
        ].map((text, i) => (
          <motion.div
            key={text}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.08 }}
            className="flex items-center gap-2 text-sm text-slate-600"
          >
            <CheckCircle size={18} weight="duotone" className="text-teal-500" />
            <span>{text}</span>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  );
}

export default FileUpload;