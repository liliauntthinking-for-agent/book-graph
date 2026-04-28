import React from 'react';
import type { CharacterDetail as CharacterDetailType } from '../types';

interface CharacterDetailProps {
  detail: CharacterDetailType | null;
  onClose: () => void;
}

export const CharacterDetail: React.FC<CharacterDetailProps> = ({ detail, onClose }) => {
  if (!detail) return null;

  const getRoleIcon = (role: string): string => {
    const roleLower = role.toLowerCase();
    if (roleLower.includes('主角') || roleLower.includes('主')) return '👑';
    if (roleLower.includes('配')) return '🎭';
    if (roleLower.includes('反') || roleLower.includes('敌')) return '⚔️';
    return '👤';
  };

  const getRoleColor = (role: string): string => {
    const roleLower = role.toLowerCase();
    if (roleLower.includes('主角') || roleLower.includes('主')) return 'bg-red-100 text-red-700';
    if (roleLower.includes('配')) return 'bg-blue-100 text-blue-700';
    if (roleLower.includes('反') || roleLower.includes('敌')) return 'bg-purple-100 text-purple-700';
    return 'bg-green-100 text-green-700';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-primary-50 to-white flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-white rounded-full shadow-md flex items-center justify-center text-3xl">
              {getRoleIcon(detail.role)}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{detail.name}</h2>
              <span className={`
                inline-flex items-center px-3 py-1 rounded-full text-sm font-medium mt-2
                ${getRoleColor(detail.role)}
              `}>
                {detail.role}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content - 两列布局，高度平衡 */}
        <div className="flex-1 p-6 overflow-hidden">
          <div className="grid grid-cols-2 gap-6 h-full">
            {/* 左列：简介 + 别名 + 人物关系 */}
            <div className="flex flex-col space-y-4 overflow-hidden">
              {/* 人物简介 */}
              {detail.description && (
                <div className="flex-shrink-0">
                  <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center">
                    <svg className="w-4 h-4 mr-2 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    人物简介
                  </h4>
                  <div className="bg-gray-50 rounded-lg p-4 overflow-y-auto" style={{ maxHeight: '150px' }}>
                    <p className="text-sm text-gray-700 leading-relaxed">{detail.description}</p>
                  </div>
                </div>
              )}

              {/* 别名 */}
              {detail.aliases && detail.aliases.length > 0 && (
                <div className="flex-shrink-0">
                  <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center">
                    <svg className="w-4 h-4 mr-2 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                    别名/称呼 ({detail.aliases.length})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {detail.aliases.map((alias, idx) => (
                      <span key={idx} className="bg-primary-100 text-primary-700 px-3 py-1.5 rounded-lg text-sm">
                        {alias}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 人物关系 */}
              <div className="flex-1 min-h-0">
                <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center">
                  <svg className="w-4 h-4 mr-2 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  人物关系 ({detail.relations.length})
                </h4>
                <div className="overflow-y-auto pr-2 h-full">
                  <div className="space-y-2">
                    {detail.relations.map((rel, idx) => (
                      <div key={idx} className="bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center text-lg font-medium text-primary-700">
                              {rel.to.charAt(0)}
                            </div>
                            <div>
                              <p className="text-base font-medium text-gray-900">{rel.to}</p>
                              <p className="text-xs text-gray-500">{rel.type}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-3">
                            <div className="flex items-center space-x-1">
                              {[...Array(5)].map((_, i) => (
                                <div
                                  key={i}
                                  className={`w-2 h-5 rounded-sm ${i < rel.strength ? 'bg-primary-500' : 'bg-gray-200'}`}
                                />
                              ))}
                            </div>
                            <span className="text-xs text-gray-400 bg-gray-200 px-2 py-0.5 rounded">第{rel.chapter}章</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 右列：出场章节 */}
            <div className="flex flex-col overflow-hidden">
              <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center flex-shrink-0">
                <svg className="w-4 h-4 mr-2 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                出场章节 ({detail.appearances.length})
              </h4>
              <div className="flex-1 overflow-y-auto pr-2 min-h-0">
                <div className="space-y-2">
                  {detail.appearances.map((app, idx) => (
                    <div key={idx} className="bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium text-gray-900">{app.chapterTitle}</p>
                        <span className="text-xs text-gray-400 bg-gray-200 px-2 py-1 rounded">第 {app.chapterIndex} 章</span>
                      </div>
                      {app.summary && (
                        <p className="text-xs text-gray-600 leading-relaxed">{app.summary}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};