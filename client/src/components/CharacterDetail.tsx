import React from 'react';
import { motion } from 'framer-motion';
import {
  X,
  User,
  IdentificationCard,
  Users,
  BookOpen
} from '@phosphor-icons/react';
import type { CharacterDetail as CharacterDetailType } from '../types';

interface CharacterDetailProps {
  detail: CharacterDetailType | null;
  onClose: () => void;
}

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 100, damping: 20 }
  }
};

export const CharacterDetail: React.FC<CharacterDetailProps> = ({ detail, onClose }) => {
  if (!detail) return null;

  const getRoleColor = (role: string): string => {
    const roleLower = role.toLowerCase();
    if (roleLower.includes('主角') || roleLower.includes('主')) return 'bg-rose-100 text-rose-700 border-rose-200';
    if (roleLower.includes('配')) return 'bg-cyan-100 text-cyan-700 border-cyan-200';
    if (roleLower.includes('反') || roleLower.includes('敌')) return 'bg-slate-200 text-slate-700 border-slate-300';
    return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ type: "spring", stiffness: 100, damping: 20 }}
        onClick={(e) => e.stopPropagation()}
        className="glass rounded-[2rem] shadow-2xl w-full max-w-7xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-200/50 bg-gradient-to-r from-teal-50/80 to-transparent flex items-center justify-between">
          <div className="flex items-center gap-4">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 20, delay: 0.1 }}
              className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-teal-200/40"
            >
              <User size={32} weight="duotone" className="text-white" />
            </motion.div>
            <div>
              <motion.h2
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-2xl font-bold text-slate-900"
              >
                {detail.name}
              </motion.h2>
              <motion.span
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className={`
                  inline-flex items-center px-3 py-1 rounded-xl text-sm font-medium mt-2 border
                  ${getRoleColor(detail.role)}
                `}
              >
                {detail.role}
              </motion.span>
            </div>
          </div>
          <motion.button
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={{ scale: 0.9 }}
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            <X size={24} />
          </motion.button>
        </div>

        {/* Content */}
        <div className="flex-1 p-6 overflow-auto">
          <div className="grid grid-cols-2 gap-6">
            {/* Left Column */}
            <div className="flex flex-col gap-4">
              {/* Description */}
              {detail.description && (
                <motion.div variants={itemVariants} initial="hidden" animate="visible">
                  <div className="flex items-center gap-2 mb-2">
                    <BookOpen size={18} weight="duotone" className="text-teal-500" />
                    <h4 className="text-sm font-semibold text-slate-700">人物简介</h4>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/50">
                    <p className="text-sm text-slate-700 leading-relaxed">{detail.description}</p>
                  </div>
                </motion.div>
              )}

              {/* Aliases */}
              {detail.aliases && detail.aliases.length > 0 && (
                <motion.div variants={itemVariants} initial="hidden" animate="visible" transition={{ delay: 0.1 }}>
                  <div className="flex items-center gap-2 mb-2">
                    <IdentificationCard size={18} weight="duotone" className="text-teal-500" />
                    <h4 className="text-sm font-semibold text-slate-700">
                      别名/称呼 ({detail.aliases.length})
                    </h4>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {detail.aliases.map((alias, idx) => (
                      <motion.span
                        key={idx}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: idx * 0.05 }}
                        className="bg-teal-50 text-teal-700 px-3 py-1.5 rounded-xl text-sm border border-teal-100"
                      >
                        {alias}
                      </motion.span>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Relations */}
              <motion.div variants={itemVariants} initial="hidden" animate="visible" transition={{ delay: 0.2}} className="flex-1 min-h-0">
                <div className="flex items-center gap-2 mb-2">
                  <Users size={18} weight="duotone" className="text-teal-500" />
                  <h4 className="text-sm font-semibold text-slate-700">
                    人物关系 ({detail.relations.length})
                  </h4>
                </div>
                <div className="overflow-y-auto max-h-[300px] pr-2">
                  <div className="space-y-2">
                    {detail.relations.map((rel, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.06 }}
                        whileHover={{ scale: 1.01, x: 4 }}
                        className="bg-slate-50 rounded-xl p-4 border border-slate-200/50"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-100 to-cyan-100 flex items-center justify-center text-lg font-medium text-teal-700 border border-teal-200">
                              {rel.to.charAt(0)}
                            </div>
                            <div>
                              <p className="text-base font-medium text-slate-900">{rel.to}</p>
                              <p className="text-xs text-slate-500">{rel.type}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1">
                              {[...Array(5)].map((_, i) => (
                                <motion.div
                                  key={i}
                                  initial={{ scaleY: 0 }}
                                  animate={{ scaleY: 1 }}
                                  transition={{ delay: idx * 0.06 + i * 0.04 }}
                                  className={`w-2 h-5 rounded-sm origin-bottom ${
                                    i < rel.strength ? 'bg-gradient-to-t from-teal-400 to-cyan-500' : 'bg-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded-lg">第{rel.chapter}章</span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Right Column: Appearances */}
            <motion.div variants={itemVariants} initial="hidden" animate="visible" transition={{ delay: 0.3 }} className="flex flex-col">
              <div className="flex items-center gap-2 mb-2">
                <BookOpen size={18} weight="duotone" className="text-teal-500" />
                <h4 className="text-sm font-semibold text-slate-700">
                  出场章节 ({detail.appearances.length})
                </h4>
              </div>
              <div className="overflow-y-auto max-h-[600px] pr-2 flex-1">
                <div className="space-y-2">
                  {detail.appearances.map((app, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.08 }}
                      whileHover={{ scale: 1.01 }}
                      className="bg-slate-50 rounded-xl p-4 border border-slate-200/50"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium text-slate-900">{app.chapterTitle}</p>
                        <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded-lg">第 {app.chapterIndex} 章</span>
                      </div>
                      {app.summary && (
                        <p className="text-xs text-slate-600 leading-relaxed">{app.summary}</p>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};