import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
    if (e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, []);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  }, []);

  const handleFile = async (file: File) => {
    const allowedTypes = ['.epub', '.txt'];
    const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!allowedTypes.includes(fileExt)) {
      setError('只支持 EPUB 和 TXT 格式');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('文件大小不能超过 50MB');
      return;
    }

    setIsUploading(true);
    setUploadMessage('上传中...');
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
        setUploadMessage('上传成功！开始分析');
        onUploadSuccess(data.bookId);

        setTimeout(() => {
          setUploadMessage('');
          setIsUploading(false);
        }, 3000);
      } else {
        throw new Error('上传失败');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '上传出错');
      setIsUploading(false);
      setUploadMessage('');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative"
    >
      {/* Floating card */}
      <motion.div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        animate={isDragging ? { scale: 1.02, borderColor: '#14b8a6' } : { scale: 1 }}
        className={`
          relative bg-white/90 backdrop-blur-md rounded-2xl p-8 border-2 border-dashed
          transition-colors duration-200 cursor-pointer
          ${isDragging ? 'border-teal-400 bg-teal-50/50' : 'border-slate-300 hover:border-teal-300'}
          ${isUploading ? 'pointer-events-none' : ''}
        `}
      >
        {/* Icon */}
        <motion.div
          animate={isDragging ? { y: -8 } : { y: 0 }}
          className="flex justify-center mb-4"
        >
          {isUploading ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            >
              <CloudArrowUp size={48} weight="duotone" className="text-teal-500" />
            </motion.div>
          ) : (
            <motion.div
              whileHover={{ y: -4 }}
            >
              <UploadSimple size={48} weight="duotone" className={isDragging ? 'text-teal-500' : 'text-slate-400'} />
            </motion.div>
          )}
        </motion.div>

        {/* Text */}
        <div className="text-center">
          <h3 className="text-lg font-medium text-slate-800 mb-1">
            {isUploading ? uploadMessage : '拖放文件到此处'}
          </h3>
          {!isUploading && (
            <p className="text-sm text-slate-500">
              或点击选择 · EPUB / TXT · 最大 50MB
            </p>
          )}
        </div>

        {/* Hidden input */}
        {!isUploading && (
          <input
            type="file"
            accept=".epub,.txt"
            onChange={handleFileInput}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        )}
      </motion.div>

      {/* Error message */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute -bottom-16 left-0 right-0 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 justify-center"
          >
            <Info size={18} weight="fill" className="text-rose-500" />
            <span className="text-sm text-rose-700">{error}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default FileUpload;