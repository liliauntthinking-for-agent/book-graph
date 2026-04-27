import { useState, useMemo } from 'react'
import { Character } from '../types'

interface CharacterListProps {
  characters: Character[]
  onCharacterClick: (characterName: string) => void
  selectedCharacter?: string | null
}

function CharacterList({ characters, onCharacterClick, selectedCharacter }: CharacterListProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState<'name' | 'importance'>('importance')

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

    // Sort
    return filtered.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name, 'zh-CN')
      }
      // Sort by importance (role length as proxy, or just keep original order)
      return 0
    })
  }, [characters, searchTerm, sortBy])

  // Calculate importance indicator
  const getImportanceLevel = (index: number, total: number) => {
    if (index < total * 0.2) return { level: 'high', color: 'bg-red-500', label: '重要' }
    if (index < total * 0.5) return { level: 'medium', color: 'bg-yellow-500', label: '次要' }
    return { level: 'low', color: 'bg-gray-400', label: '一般' }
  }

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
            onClick={() => setSortBy('importance')}
            className={`px-2 py-1 text-xs rounded ${
              sortBy === 'importance'
                ? 'bg-primary-100 text-primary-700'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            重要程度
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
            {filteredCharacters.map((character, index) => {
              const importance = getImportanceLevel(index, filteredCharacters.length)
              const isSelected = selectedCharacter === character.name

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
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium ${importance.color} text-white`}
                        >
                          {importance.label}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {character.role}
                      </p>
                      {character.description && (
                        <p className="text-xs text-gray-600 mt-1 line-clamp-2 italic">
                          {character.description.slice(0, 50)}{character.description.length > 50 ? '...' : ''}
                        </p>
                      )}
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
