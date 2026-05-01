import { motion } from 'framer-motion';
import { BookOpen, Upload, House } from '@phosphor-icons/react';

interface HeaderProps {
  bookTitle: string | null;
  onUploadNew: () => void;
  currentView?: 'upload' | 'graph';
}

export const Header: React.FC<HeaderProps> = ({ bookTitle, onUploadNew, currentView = 'upload' }) => {
  const isInUploadView = currentView === 'upload';

  return (
    <motion.header
      initial={{ y: -10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 100, damping: 20 }}
      className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200/50"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          {/* Logo */}
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onUploadNew}
            className="flex items-center gap-2 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
              <BookOpen size={18} weight="duotone" className="text-white" />
            </div>
            <span className="text-lg font-semibold text-slate-900">人物图谱</span>
          </motion.div>

          {/* Book Title & Upload */}
          <div className="flex items-center gap-3">
            {bookTitle && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-100"
              >
                <BookOpen size={14} weight="duotone" className="text-teal-500" />
                <span className="text-sm text-teal-700 truncate max-w-[200px]">{bookTitle}</span>
              </motion.div>
            )}

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={onUploadNew}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg shadow-sm hover:shadow-md transition-all ${
                isInUploadView
                  ? 'bg-slate-100 text-slate-700'
                  : 'bg-gradient-to-r from-teal-500 to-cyan-500 text-white'
              }`}
            >
              {isInUploadView ? (
                <>
                  <House size={16} weight="duotone" />
                  回到首页
                </>
              ) : (
                <>
                  <Upload size={16} weight="duotone" />
                  上传新书
                </>
              )}
            </motion.button>
          </div>
        </div>
      </div>
    </motion.header>
  );
};