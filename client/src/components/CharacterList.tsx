import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MagnifyingGlass, User, CaretRight, Users } from '@phosphor-icons/react';
import { Character } from '../types';

interface CharacterListProps {
  characters: Character[];
  onCharacterClick: (characterName: string) => void;
  selectedCharacter?: string | null;
  horizontal?: boolean;
}

function CharacterList({ characters, onCharacterClick, selectedCharacter, horizontal = false }: CharacterListProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredCharacters = useMemo(() => {
    let filtered = characters;

    if (searchTerm) {
      filtered = filtered.filter(char =>
        char.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        char.role.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    return filtered.sort((a, b) => (b.weight || 0) - (a.weight || 0));
  }, [characters, searchTerm]);

  const itemVariants = {
    hidden: { opacity: 0, scale: 0.9 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: { type: "spring" as const, stiffness: 100, damping: 20 }
    }
  };

  // Horizontal layout
  if (horizontal) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 100, damping: 20 }}
        className="glass rounded-[2rem] shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)]"
      >
        <div className="p-4 border-b border-slate-200/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
              <Users size={16} weight="duotone" className="text-white" />
            </div>
            <h3 className="text-sm font-semibold text-slate-800">
              人物列表
              <span className="ml-2 text-xs text-slate-500 font-normal">({filteredCharacters.length})</span>
            </h3>
          </div>
        </div>

        <div className="p-3 overflow-x-auto">
          <div className="flex gap-2 pb-2" style={{ minWidth: 'min-content' }}>
            <AnimatePresence>
              {filteredCharacters.map((character, i) => {
                const isSelected = selectedCharacter === character.name;
                const weight = character.weight || 10;

                return (
                  <motion.button
                    key={character.name}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ delay: i * 0.03 }}
                    whileHover={{ scale: 1.05, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onCharacterClick(character.name)}
                    className={`
                      flex-shrink-0 px-4 py-3 rounded-xl transition-all min-w-[120px]
                      ${isSelected
                        ? 'bg-gradient-to-br from-teal-50 to-cyan-50 border-2 border-teal-400 shadow-md shadow-teal-100'
                        : 'bg-slate-50 border-2 border-transparent hover:bg-slate-100 hover:border-slate-200'
                      }
                    `}
                  >
                    <div className="text-center">
                      <div className="font-medium text-slate-800 text-sm truncate">
                        {character.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {character.role}
                      </div>
                      <div className="mt-2 flex items-center justify-center gap-1">
                        {[...Array(5)].map((_, idx) => (
                          <motion.div
                            key={idx}
                            initial={{ scaleY: 0 }}
                            animate={{ scaleY: 1 }}
                            transition={{ delay: i * 0.03 + idx * 0.05 }}
                            className={`w-1.5 h-3 rounded-sm origin-bottom ${
                              idx < Math.min(5, Math.ceil(weight / 200))
                                ? 'bg-gradient-to-t from-teal-400 to-cyan-500'
                                : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    );
  }

  // Vertical layout
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 100, damping: 20 }}
      className="glass rounded-[2rem] shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)] h-[600px] flex flex-col"
    >
      {/* Header */}
      <div className="p-5 border-b border-slate-200/50">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
            <Users size={20} weight="duotone" className="text-white" />
          </div>
          <h3 className="text-lg font-semibold text-slate-800">
            人物列表
            <span className="ml-2 text-sm text-slate-500 font-normal">({filteredCharacters.length})</span>
          </h3>
        </div>

        {/* Search */}
        <div className="relative">
          <MagnifyingGlass
            size={18}
            weight="duotone"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="搜索人物..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400/50 focus:border-teal-400 transition-all"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-3">
        <AnimatePresence>
          {filteredCharacters.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-12 text-slate-400"
            >
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <User size={48} weight="duotone" className="mx-auto mb-3 opacity-50" />
              </motion.div>
              <p className="text-sm">未找到匹配的人物</p>
            </motion.div>
          ) : (
            <div className="space-y-2">
              {filteredCharacters.map((character, i) => {
                const isSelected = selectedCharacter === character.name;
                const weight = character.weight || 10;

                return (
                  <motion.button
                    key={character.name}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: i * 0.04 }}
                    whileHover={{ scale: 1.01, x: 4 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => onCharacterClick(character.name)}
                    className={`
                      w-full text-left p-4 rounded-xl transition-all
                      ${isSelected
                        ? 'bg-gradient-to-br from-teal-50 to-cyan-50 border-2 border-teal-400 shadow-md shadow-teal-100'
                        : 'bg-slate-50 border-2 border-transparent hover:bg-slate-100 hover:border-slate-200'
                      }
                    `}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            isSelected ? 'bg-teal-100' : 'bg-slate-100'
                          }`}>
                            <User
                              size={16}
                              weight={isSelected ? "fill" : "duotone"}
                              className={isSelected ? 'text-teal-600' : 'text-slate-500'}
                            />
                          </div>
                          <span className="font-medium text-slate-800 truncate">
                            {character.name}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 ml-10">
                          {character.role}
                        </p>
                        <div className="mt-2 flex items-center gap-2 ml-10">
                          <div className="flex gap-0.5">
                            {[...Array(5)].map((_, idx) => (
                              <div
                                key={idx}
                                className={`w-1.5 h-3 rounded-sm ${
                                  idx < Math.min(5, Math.ceil(weight / 200))
                                    ? 'bg-gradient-to-t from-teal-400 to-cyan-500'
                                    : 'bg-slate-200'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-xs text-slate-400">{weight}</span>
                        </div>
                      </div>
                      <CaretRight
                        size={18}
                        weight="duotone"
                        className={`flex-shrink-0 ml-2 ${
                          isSelected ? 'text-teal-500' : 'text-slate-300'
                        }`}
                      />
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-slate-200/50 bg-slate-50/50">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>共 {characters.length} 个人物</span>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="text-teal-600 hover:text-teal-700 font-medium"
            >
              清除搜索
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default CharacterList;