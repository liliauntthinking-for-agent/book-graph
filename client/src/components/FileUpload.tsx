import { useState, useCallback } from 'react'
import { UploadResponse } from '../types'

interface FileUploadProps {
  onUploadSuccess: (bookId: string, title: string, totalChapters: number) => void
}

function FileUpload({ onUploadSuccess }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    const files = e.dataTransfer.files
    if (files.length > 0) {
      handleFile(files[0])
    }
  }, [])

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      handleFile(files[0])
    }
  }, [])

  const handleFile = async (file: File) => {
    // Validate file type
    const allowedTypes = ['.epub', '.txt']
    const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase()

    if (!allowedTypes.includes(fileExt)) {
      setError('只支持 EPUB 和 TXT 格式的文件')
      return
    }

    // Validate file size (50MB)
    if (file.size > 50 * 1024 * 1024) {
      setError('文件大小不能超过 50MB')
      return
    }

    setIsUploading(true)
    setUploadProgress(0)
    setStatusMessage('准备上传...')
    setError(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      // 使用 fetch 发送请求，手动处理 SSE
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('无法读取响应')
      }

      let buffer = ''
      let resultData: UploadResponse | null = null

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })

        // 解析 SSE 事件
        const events = buffer.split('\n\n')
        buffer = events.pop() || ''

        for (const event of events) {
          if (!event.trim()) continue

          const eventMatch = event.match(/^event:\s*(.+)$/m)
          const dataMatch = event.match(/^data:\s*(.+)$/m)

          if (eventMatch && dataMatch) {
            const eventType = eventMatch[1].trim()
            const dataStr = dataMatch[1].trim()

            try {
              const data = JSON.parse(dataStr)

              if (eventType === 'progress') {
                // 更新进度和状态消息
                if (data.total && data.current) {
                  const progress = Math.round((data.current / data.total) * 100)
                  setUploadProgress(progress)
                } else if (data.stage === 'parsing') {
                  setUploadProgress(5)
                } else if (data.stage === 'parsed') {
                  setUploadProgress(10)
                } else if (data.stage === 'building') {
                  setUploadProgress(95)
                }

                setStatusMessage(data.message || '')
              } else if (eventType === 'complete') {
                setUploadProgress(100)
                setStatusMessage('分析完成！')
                resultData = data
              } else if (eventType === 'error') {
                throw new Error(data.error || '分析失败')
              }
            } catch (e) {
              if (e instanceof Error && e.message !== '分析失败') {
                console.error('解析 SSE 数据失败:', e)
              } else {
                throw e
              }
            }
          }
        }
      }

      if (resultData && resultData.success) {
        onUploadSuccess(resultData.bookId, resultData.title, resultData.totalChapters)
      } else {
        throw new Error('上传失败')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '上传过程中发生错误')
      setIsUploading(false)
      setUploadProgress(0)
      setStatusMessage('')
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-8">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          relative border-2 border-dashed rounded-xl p-12 text-center
          transition-all duration-200 ease-in-out
          ${isDragging
            ? 'border-primary-500 bg-primary-50'
            : 'border-gray-300 hover:border-gray-400 bg-gray-50'
          }
          ${isUploading ? 'pointer-events-none' : ''}
        `}
      >
        {/* Upload Icon */}
        <div className="mb-4">
          <svg
            className={`mx-auto h-16 w-16 ${isDragging ? 'text-primary-500' : 'text-gray-400'}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
            />
          </svg>
        </div>

        {/* Upload Text */}
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-gray-800">
            {isUploading ? statusMessage : '拖放文件到此处'}
          </h3>
          {!isUploading && (
            <>
              <p className="text-sm text-gray-500">
                或者点击选择文件
              </p>
              <p className="text-xs text-gray-400">
                支持 EPUB、TXT 格式，最大 50MB
              </p>
            </>
          )}
        </div>

        {/* File Input */}
        {!isUploading && (
          <input
            type="file"
            accept=".epub,.txt"
            onChange={handleFileInput}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        )}

        {/* Progress Bar */}
        {isUploading && (
          <div className="mt-6">
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-primary-500 h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              ></div>
            </div>
            <p className="text-sm text-gray-600 mt-2">{uploadProgress}%</p>
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center">
            <svg className="h-5 w-5 text-red-400 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-red-700">{error}</span>
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
        <div className="flex items-start space-x-2">
          <svg className="h-5 w-5 text-primary-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>自动识别章节结构</span>
        </div>
        <div className="flex items-start space-x-2">
          <svg className="h-5 w-5 text-primary-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>提取人物关系网络</span>
        </div>
        <div className="flex items-start space-x-2">
          <svg className="h-5 w-5 text-primary-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>可视化时间轴演进</span>
        </div>
        <div className="flex items-start space-x-2">
          <svg className="h-5 w-5 text-primary-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>分析人物重要程度</span>
        </div>
      </div>
    </div>
  )
}

export default FileUpload
