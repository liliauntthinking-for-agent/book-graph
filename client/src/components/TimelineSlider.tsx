import { useState, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ClockCounter, ArrowRight } from '@phosphor-icons/react';

interface TimelineSliderProps {
  totalChapters: number;
  currentChapter: number;
  onChapterChange: (chapter: number) => void;
}

function TimelineSlider({ totalChapters, currentChapter, onChapterChange }: TimelineSliderProps) {
  const [localChapter, setLocalChapter] = useState(currentChapter);
  const [isDragging, setIsDragging] = useState(false);
  const [inputValue, setInputValue] = useState<string>(String(currentChapter));

  useEffect(() => {
    setLocalChapter(currentChapter);
    setInputValue(String(currentChapter));
  }, [currentChapter]);

  const handleSliderChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value);
    setLocalChapter(value);
    setInputValue(String(value));
  }, []);

  const handleSliderMouseDown = useCallback(() => {
    setIsDragging(true);
  }, []);

  const handleSliderMouseUp = useCallback(() => {
    setIsDragging(false);
    onChapterChange(localChapter);
  }, [localChapter, onChapterChange]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  }, []);

  const handleInputSubmit = useCallback(() => {
    const value = parseInt(inputValue);
    if (value >= 1 && value <= totalChapters) {
      setLocalChapter(value);
      onChapterChange(value);
    } else {
      setInputValue(String(localChapter));
    }
  }, [inputValue, localChapter, totalChapters, onChapterChange]);

  const handleInputKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleInputSubmit();
    }
  }, [handleInputSubmit]);

  const handleReset = useCallback(() => {
    setLocalChapter(totalChapters);
    setInputValue(String(totalChapters));
    onChapterChange(totalChapters);
  }, [totalChapters, onChapterChange]);

  const progressPercent = (localChapter / totalChapters) * 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 100, damping: 20 }}
      className="glass rounded-[2rem] shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)] p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
            <ClockCounter size={20} weight="duotone" className="text-white" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-800">时间轴控制</h3>
            <p className="text-sm text-slate-500">
              拖动滑块或输入章节号查看人物关系
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleReset}
            className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors flex items-center gap-2"
          >
            <ArrowRight size={16} weight="duotone" className="text-teal-500" />
            显示全部
          </motion.button>

          <motion.div
            whileHover={{ scale: 1.02 }}
            className="flex items-center px-4 py-2 rounded-xl bg-gradient-to-r from-teal-50 to-cyan-50 border border-teal-100"
          >
            <input
              type="number"
              min={1}
              max={totalChapters}
              value={inputValue}
              onChange={handleInputChange}
              onBlur={handleInputSubmit}
              onKeyDown={handleInputKeyDown}
              className="w-14 text-2xl font-bold text-teal-700 bg-transparent border-none outline-none text-center"
            />
            <span className="text-sm text-teal-500 mx-1">/</span>
            <span className="text-sm text-teal-500">{totalChapters}</span>
            <span className="text-xs text-teal-400 ml-1">章</span>
          </motion.div>
        </div>
      </div>

      {/* Slider */}
      <div className="relative py-4">
        <div className="absolute top-1/2 left-0 right-0 h-1.5 bg-slate-100 rounded-full -translate-y-1/2">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="h-full bg-gradient-to-r from-teal-400 to-cyan-500 rounded-full"
          />
        </div>

        <input
          type="range"
          min={1}
          max={totalChapters}
          value={localChapter}
          onChange={handleSliderChange}
          onMouseDown={handleSliderMouseDown}
          onMouseUp={handleSliderMouseUp}
          onTouchStart={handleSliderMouseDown}
          onTouchEnd={handleSliderMouseUp}
          className="relative w-full h-1.5 bg-transparent appearance-none cursor-pointer z-10"
        />

        {/* Markers */}
        {totalChapters <= 20 && (
          <div className="absolute top-1/2 left-0 right-0 -translate-y-1/2 pointer-events-none">
            <div className="flex justify-between px-1">
              {Array.from({ length: totalChapters }, (_, i) => i + 1).map((chapter) => (
                <motion.div
                  key={chapter}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: chapter * 0.02 }}
                  className={`w-1 h-3 rounded-full transition-colors ${
                    chapter <= localChapter ? 'bg-teal-400' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Labels */}
      <div className="flex justify-between text-xs text-slate-400 mt-2">
        <span>第 1 章</span>
        <span>第 {Math.round(totalChapters / 4)} 章</span>
        <span>第 {Math.round(totalChapters / 2)} 章</span>
        <span>第 {Math.round(totalChapters * 3 / 4)} 章</span>
        <span>第 {totalChapters} 章</span>
      </div>

      {/* Info */}
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mt-4 p-3 rounded-xl bg-teal-50 border border-teal-100 text-sm text-teal-700 flex items-center gap-2"
          >
            <ArrowRight size={16} weight="duotone" />
            显示从第 1 章到第 {localChapter} 章的人物关系
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

import { AnimatePresence } from 'framer-motion';
export default TimelineSlider;