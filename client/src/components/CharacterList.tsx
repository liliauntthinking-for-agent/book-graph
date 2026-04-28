import { useState, useMemo } from 'react'
import { Character } from '../types'

interface CharacterListProps {
  characters: Character[]
  onCharacterClick: (characterName: string) => void
  selectedCharacter?: string | null
  horizontal?: boolean  // 横向布局模式
}

function CharacterList({ characters, onCharacterClick, selectedCharacter, horizontal = false }: CharacterListProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState<'name' | 'weight'>('weight')

  // Filter and sort characters
  const filteredCharacters = useMemo(() => {
    let filtered = characters

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(char =>
        char.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        char.role.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    // Sort by weight (desc) or name
    return filtered.sort((a, b) => {
      if (sortBy === 'weight') {
        return (b.weight || 0) - (a.weight || 0)
      }
      return a.name.localeCompare(b.name, 'zh-CN')
    })
  }, [characters, searchTerm, sortBy])

  // 横向布局
  if (horizontal) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        <div className="p-3 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-800">
            人物列表
            <span className="ml-2 text-xs text-gray-500">({filteredCharacters.length})</span>
          </h3>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setSortBy('weight')}
              className={`px-2 py-1 text-xs rounded ${
                sortBy === 'weight'
                  ? 'bg-primary-100 text-primary-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              权重排序
            </button>
            <button
              onClick={() => setSortBy('name')}
              className={`px-2 py-1 text-xs rounded ${
                sortBy === 'name'
                  ? 'bg-primary-100 text-primary-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              名称排序
            </button>
          </div>
        </div>

        <div className="p-2 overflow-x-auto">
          <div className="flex space-x-2 pb-2" style={{ minWidth: 'min-content' }}>
            {filteredCharacters.map((character) => {
              const isSelected = selectedCharacter === character.name
              const weight = character.weight || 10

              return (
                <button
                  key={character.name}
                  onClick={() => onCharacterClick(character.name)}
                  className={`
                    flex-shrink-0 px-3 py-2 rounded-lg transition-all duration-200 min-w-[100px]
                    ${isSelected
                      ? 'bg-primary-50 border-2 border-primary-500'
                      : 'bg-gray-50 border-2 border-transparent hover:bg-gray-100'
                    }
                  `}
                >
                  <div className="text-center">
                    <div className="font-medium text-gray-800 text-sm truncate">
                      {character.name}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {character.role}
                    </div>
                    <div className="mt-1 flex items-center justify-center">
                      <div className="flex space-x-0.5">
                        {[...Array(5)].map((_, i) => (
                          <div
                            key={i}
                            className={`w-1 h-2 rounded-sm ${
                              i < Math.min(5, Math.ceil(weight / 200))
                                ? 'bg-primary-500'
                                : 'bg-gray-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // 纵向布局（原有布局）

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 h-[600px] flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-100">
        <h3 className="text-lg font-semibold text-gray-800 mb-3">
          人物列表
          <span className="ml-2 text-sm text-gray-500">({filteredCharacters.length})</span>
        </h3>

        {/* Search */}
        <div className="relative mb-3">
          <input
            type="text"
            placeholder="搜索人物..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>

        {/* Sort Options */}
        <div className="flex items-center space-x-2">
          <span className="text-xs text-gray-500">排序:</span>
          <button
            onClick={() => setSortBy('weight')}
            className={`px-2 py-1 text-xs rounded ${
              sortBy === 'weight'
                ? 'bg-primary-100 text-primary-700'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            权重
          </button>
          <button
            onClick={() => setSortBy('name')}
            className={`px-2 py-1 text-xs rounded ${
              sortBy === 'name'
                ? 'bg-primary-100 text-primary-700'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            名称
          </button>
        </div>
      </div>

      {/* Character List */}
      <div className="flex-1 overflow-y-auto p-2">
        {filteredCharacters.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <svg
              className="mx-auto h-12 w-12 text-gray-300 mb-2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
            <p className="text-sm">未找到匹配的人物</p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredCharacters.map((character) => {
              const isSelected = selectedCharacter === character.name
              const weight = character.weight || 10

              return (
                <button
                  key={character.name}
                  onClick={() => onCharacterClick(character.name)}
                  className={`
                    w-full text-left p-3 rounded-lg transition-all duration-200
                    ${isSelected
                      ? 'bg-primary-50 border-2 border-primary-500'
                      : 'bg-gray-50 border-2 border-transparent hover:bg-gray-100'
                    }
                  `}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium text-gray-800 truncate">
                          {character.name}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {character.role}
                      </p>
                      <div className="mt-1 flex items-center space-x-2">
                        <div className="flex space-x-0.5">
                          {[...Array(5)].map((_, i) => (
                            <div
                              key={i}
                              className={`w-1 h-2 rounded-sm ${
                                i < Math.min(5, Math.ceil(weight / 200))
                                  ? 'bg-primary-500'
                                  : 'bg-gray-200'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-xs text-gray-400">{weight}</span>
                      </div>
                    </div>
                    <svg
                      className={`h-4 w-4 flex-shrink-0 ml-2 ${
                        isSelected ? 'text-primary-500' : 'text-gray-300'
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-gray-100 bg-gray-50">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>共 {characters.length} 个人物</span>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="text-primary-600 hover:text-primary-700"
            >
              清除搜索
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default CharacterList
