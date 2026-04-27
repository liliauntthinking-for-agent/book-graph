import { CharacterDetail } from '../types'

interface CharacterCardProps {
  character: CharacterDetail
  onClose: () => void
}

function CharacterCard({ character, onClose }: CharacterCardProps) {
  // Group relations by target character
  const groupedRelations = character.relations.reduce((acc, relation) => {
    if (!acc[relation.to]) {
      acc[relation.to] = []
    }
    acc[relation.to].push(relation)
    return acc
  }, {} as Record<string, typeof character.relations>)

  // Sort relations by strength
  const sortedRelations = Object.entries(groupedRelations)
    .map(([name, relations]) => ({
      name,
      relations,
      maxStrength: Math.max(...relations.map(r => r.strength))
    }))
    .sort((a, b) => b.maxStrength - a.maxStrength)

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary-500 to-primary-600 p-6 text-white">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-bold">{character.name}</h2>
              <p className="text-primary-100 mt-1 text-sm">{character.role}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Stats */}
          <div className="flex items-center space-x-6 mt-4">
            <div className="flex items-center space-x-2">
              <svg className="h-5 w-5 text-primary-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              <span className="text-sm">
                <strong>{character.appearances.length}</strong> 章出场
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <svg className="h-5 w-5 text-primary-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span className="text-sm">
                <strong>{Object.keys(groupedRelations).length}</strong> 个人物关联
              </span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Appearances Section */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center">
              <svg className="h-5 w-5 mr-2 text-primary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              出场章节
            </h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {character.appearances.slice(0, 5).map((appearance, index) => (
                <div
                  key={index}
                  className="p-3 bg-gray-50 rounded-lg border border-gray-100"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-sm text-gray-800">
                      第 {appearance.chapterIndex} 章
                    </span>
                    <span className="text-xs text-gray-500">
                      {appearance.chapterTitle}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 line-clamp-2">
                    {appearance.summary}
                  </p>
                </div>
              ))}
              {character.appearances.length > 5 && (
                <p className="text-xs text-gray-500 text-center py-2">
                  还有 {character.appearances.length - 5} 个章节...
                </p>
              )}
            </div>
          </div>

          {/* Relations Section */}
          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center">
              <svg className="h-5 w-5 mr-2 text-primary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              人物关系
            </h3>
            <div className="space-y-3">
              {sortedRelations.slice(0, 8).map(({ name, relations, maxStrength }) => (
                <div
                  key={name}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100"
                >
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-medium text-sm text-gray-800">{name}</span>
                      <div className="flex flex-wrap gap-1">
                        {relations.slice(0, 2).map((rel, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-primary-100 text-primary-700"
                          >
                            {rel.type}
                          </span>
                        ))}
                        {relations.length > 2 && (
                          <span className="text-xs text-gray-400">+{relations.length - 2}</span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      首次出现在第 {Math.min(...relations.map(r => r.chapter))} 章
                    </p>
                  </div>
                  <div className="flex items-center space-x-2 ml-4">
                    <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-primary-400 to-primary-600 rounded-full"
                        style={{ width: `${(maxStrength / 10) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs text-gray-500 w-6 text-right">{maxStrength}</span>
                  </div>
                </div>
              ))}
              {sortedRelations.length > 8 && (
                <p className="text-xs text-gray-500 text-center py-2">
                  还有 {sortedRelations.length - 8} 个关系...
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}

export default CharacterCard
