import { motion } from 'framer-motion';
import { BookOpen, Upload } from '@phosphor-icons/react';

interface HeaderProps {
  bookTitle: string | null;
  onUploadNew: () => void;
}

export const Header: React.FC<HeaderProps> = ({ bookTitle, onUploadNew }) => {
  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 100, damping: 20 }}
      className="glass sticky top-0 z-40 border-b border-slate-200/50"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onUploadNew}
            className="flex items-center gap-3 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-teal-200/40">
              <BookOpen size={24} weight="duotone" className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                人物图谱
              </h1>
              <p className="text-xs text-slate-500">电子书人物关系分析工具</p>
            </div>
          </motion.div>

          {/* Book Title & Actions */}
          <div className="flex items-center gap-4">
            {bookTitle && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="hidden md:flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100/80 border border-slate-200/50"
              >
                <BookOpen size={16} weight="duotone" className="text-teal-500" />
                <span className="text-sm font-medium text-slate-700 truncate max-w-xs">
                  {bookTitle}
                </span>
              </motion.div>
            )}

            <motion.button
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={onUploadNew}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-teal-500 to-cyan-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-teal-200/40 hover:shadow-teal-300/50 transition-shadow"
            >
              <Upload size={18} weight="duotone" />
              上传新书
            </motion.button>
          </div>
        </div>
      </div>
    </motion.header>
  );
};