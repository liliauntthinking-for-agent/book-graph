import { useState, useCallback, useEffect } from 'react'

interface TimelineSliderProps {
  totalChapters: number
  currentChapter: number
  onChapterChange: (chapter: number) => void
}

function TimelineSlider({ totalChapters, currentChapter, onChapterChange }: TimelineSliderProps) {
  const [localChapter, setLocalChapter] = useState(currentChapter)
  const [isDragging, setIsDragging] = useState(false)

  // Sync local state with props
  useEffect(() => {
    setLocalChapter(currentChapter)
  }, [currentChapter])

  const handleSliderChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value)
    setLocalChapter(value)
  }, [])

  const handleSliderMouseDown = useCallback(() => {
    setIsDragging(true)
  }, [])

  const handleSliderMouseUp = useCallback(() => {
    setIsDragging(false)
    onChapterChange(localChapter)
  }, [localChapter, onChapterChange])

  const handlePresetClick = useCallback((percentage: number) => {
    const chapter = Math.max(1, Math.round(totalChapters * percentage))
    setLocalChapter(chapter)
    onChapterChange(chapter)
  }, [totalChapters, onChapterChange])

  const handleReset = useCallback(() => {
    setLocalChapter(totalChapters)
    onChapterChange(totalChapters)
  }, [totalChapters, onChapterChange])

  // Calculate progress percentage
  const progressPercent = (localChapter / totalChapters) * 100

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">时间轴控制</h3>
          <p className="text-sm text-gray-500 mt-1">
            拖动滑块查看不同章节范围的人物关系
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleReset}
            className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
          >
            显示全部
          </button>
          <div className="px-4 py-2 bg-primary-50 rounded-lg">
            <span className="text-2xl font-bold text-primary-600">{localChapter}</span>
            <span className="text-sm text-primary-400 mx-1">/</span>
            <span className="text-sm text-primary-400">{totalChapters}</span>
            <span className="text-xs text-primary-400 ml-1">章</span>
          </div>
        </div>
      </div>

      {/* Slider Container */}
      <div className="relative py-4">
        {/* Progress Bar Background */}
        <div className="absolute top-1/2 left-0 right-0 h-2 bg-gray-200 rounded-full -translate-y-1/2">
          <div
            className="h-full bg-gradient-to-r from-primary-400 to-primary-600 rounded-full transition-all duration-150"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Range Input */}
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
          className="relative w-full h-2 bg-transparent appearance-none cursor-pointer z-10"
          style={{
            background: 'transparent',
          }}
        />

        {/* Chapter Markers */}
        <div className="absolute top-1/2 left-0 right-0 -translate-y-1/2 pointer-events-none">
          {totalChapters <= 20 && (
            <div className="flex justify-between px-1">
              {Array.from({ length: totalChapters }, (_, i) => i + 1).map((chapter) => (
                <div
                  key={chapter}
                  className={`w-1 h-3 rounded-full transition-colors ${
                    chapter <= localChapter ? 'bg-primary-500' : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Chapter Labels */}
      <div className="flex justify-between text-xs text-gray-400 mt-2">
        <span>第 1 章</span>
        <span>第 {Math.round(totalChapters / 4)} 章</span>
        <span>第 {Math.round(totalChapters / 2)} 章</span>
        <span>第 {Math.round(totalChapters * 3 / 4)} 章</span>
        <span>第 {totalChapters} 章</span>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2 mt-6 pt-4 border-t border-gray-100">
        <span className="text-sm text-gray-500 mr-2">快速跳转:</span>
        <button
          onClick={() => handlePresetClick(0.25)}
          className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
        >
          前 25%
        </button>
        <button
          onClick={() => handlePresetClick(0.5)}
          className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
        >
          前 50%
        </button>
        <button
          onClick={() => handlePresetClick(0.75)}
          className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
        >
          前 75%
        </button>
        <button
          onClick={() => handlePresetClick(1)}
          className="px-3 py-1.5 text-sm bg-primary-100 hover:bg-primary-200 text-primary-700 rounded-lg transition-colors"
        >
          全部章节
        </button>
      </div>

      {/* Info Message */}
      {isDragging && (
        <div className="mt-4 p-3 bg-blue-50 border border-blue-100 rounded-lg text-sm text-blue-700">
          <div className="flex items-center">
            <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            显示从第 1 章到第 {localChapter} 章的人物关系
          </div>
        </div>
      )}
    </div>
  )
}

export default TimelineSlider
