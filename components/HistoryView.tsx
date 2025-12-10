
import React from 'react';
import { NoteData } from '../types';

interface HistoryViewProps {
  notes: NoteData[];
  selectedNoteIds: Set<string>;
  onToggleNote: (id: string) => void;
  onViewNote: (note: NoteData) => void;
  onStartChat: () => void;
}

const HistoryView: React.FC<HistoryViewProps> = ({ 
  notes, 
  selectedNoteIds, 
  onToggleNote, 
  onViewNote,
  onStartChat 
}) => {
  if (notes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-400 animate-in fade-in duration-700">
        <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center text-4xl mb-6">
          📭
        </div>
        <p className="font-medium text-lg">暂无拜访记录</p>
        <p className="text-sm text-gray-400 mt-2">开始您的第一次拜访吧！</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-6 md:p-12 max-w-5xl mx-auto w-full">
      <div className="flex justify-between items-end mb-8">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 tracking-tight">知识库</h2>
          <p className="text-gray-500 mt-2">选择多条记录进行 AI 智能分析</p>
        </div>
        {selectedNoteIds.size > 0 && (
          <button 
            onClick={onStartChat}
            className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl shadow-lg shadow-orange-500/30 hover:bg-orange-600 hover:-translate-y-0.5 transition-all animate-in zoom-in-95 font-medium"
          >
            <span className="text-lg">✨</span>
            智能分析 ({selectedNoteIds.size})
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 overflow-y-auto pb-10">
        {notes.map(note => (
          <div 
            key={note.id}
            onClick={() => onViewNote(note)}
            className={`
              relative flex items-start gap-5 p-6 rounded-2xl border transition-all cursor-pointer group
              ${selectedNoteIds.has(note.id) 
                ? 'bg-orange-50 border-primary/30 shadow-md ring-1 ring-orange-100' 
                : 'bg-white border-gray-100 hover:border-gray-200 hover:shadow-lg hover:shadow-gray-100/50'}
            `}
          >
            <div className="pt-1" onClick={(e) => e.stopPropagation()}>
              <input 
                type="checkbox"
                checked={selectedNoteIds.has(note.id)}
                onChange={() => onToggleNote(note.id)}
                className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary cursor-pointer transition-all"
              />
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-center mb-2">
                <h3 className={`font-bold text-lg truncate pr-4 ${selectedNoteIds.has(note.id) ? 'text-primary' : 'text-gray-900'}`}>
                  {note.title || '未命名拜访'}
                </h3>
                <span className="text-xs font-medium text-gray-400 bg-gray-50 px-2 py-1 rounded-md whitespace-nowrap flex-shrink-0">
                  {new Date(note.date).toLocaleDateString()}
                </span>
              </div>
              <p className="text-sm text-gray-500 line-clamp-2 leading-relaxed mb-3">
                {note.content.substring(0, 200).replace(/[#*]/g, '') || '暂无内容...'}
              </p>
              <div className="flex gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-gray-100 text-gray-600 uppercase tracking-wide">
                  Markdown
                </span>
                {note.transcript && (
                   <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-600 uppercase tracking-wide">
                     <span>🎤</span> 包含录音
                   </span>
                )}
              </div>
            </div>
            
            <div className="opacity-0 group-hover:opacity-100 transition-opacity self-center">
               <span className="text-gray-300 text-xl">→</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default HistoryView;
