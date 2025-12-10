
import React, { useState } from 'react';
import { GuidanceStatus } from '../types';

interface ChecklistProps {
  items: string[];
  statuses: GuidanceStatus[];
}

const Checklist: React.FC<ChecklistProps> = ({ items, statuses }) => {
  const [isOpen, setIsOpen] = useState(true);

  // Calculate completion percentage
  const completedCount = statuses.filter(s => s === GuidanceStatus.COMPLETED).length;
  const progress = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <div className={`
      flex flex-col
      bg-white/80 backdrop-blur-sm
      rounded-lg
      overflow-hidden transition-all duration-300 ease-in-out
      ${isOpen ? 'w-60' : 'w-auto'}
    `}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-end gap-2 px-2 py-1.5 hover:bg-gray-50/50 rounded-lg transition-colors w-full text-right"
      >
        <div className="flex items-center gap-2">
           {isOpen && (
            <div className="flex items-center gap-2">
               <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest whitespace-nowrap">
                覆盖率
               </span>
               <span className={`text-[10px] font-mono font-medium ${progress === 100 ? 'text-green-600' : 'text-gray-500'}`}>
                 {progress}%
               </span>
            </div>
           )}
           {!isOpen && (
              <div 
                className="h-2 w-2 rounded-full" 
                style={{ backgroundColor: progress === 100 ? '#10B981' : progress > 0 ? '#F97316' : '#E5E7EB' }}
              />
           )}
        </div>
        <span className={`text-gray-400 text-xs transform transition-transform duration-300 ${isOpen ? 'rotate-0' : 'rotate-180'}`}>
           ▼
        </span>
      </button>
      
      <div className={`
        transition-all duration-300 ease-in-out overflow-hidden
        ${isOpen ? 'max-h-80 opacity-100' : 'max-h-0 opacity-0'}
      `}>
         <div className="p-2 pt-0 space-y-1 overflow-y-auto max-h-64 custom-scrollbar text-right">
            {items.map((item, index) => {
              const status = statuses[index] || GuidanceStatus.NOT_INCLUDED;
              
              let textColor = "text-gray-400";
              let decoration = "";
              
              if (status === GuidanceStatus.COMPLETED) {
                 textColor = "text-green-600 font-medium";
                 decoration = "line-through opacity-50"; // Optional: cross out completed? Or just green. User said TOC style. Let's keep it clean.
                 decoration = ""; 
              } else if (status === GuidanceStatus.PARTIAL) {
                 textColor = "text-orange-500";
              }

              return (
                <div key={index} className="group flex items-center justify-end gap-2 py-1 rounded-md transition-colors cursor-default">
                   <span className={`text-xs leading-relaxed ${textColor} ${decoration} transition-colors duration-200`}>
                     {item}
                   </span>
                   <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 transition-colors duration-200 ${
                       status === GuidanceStatus.COMPLETED ? 'bg-green-500' :
                       status === GuidanceStatus.PARTIAL ? 'bg-orange-400' :
                       'bg-gray-200 group-hover:bg-gray-300'
                   }`} />
                </div>
              );
            })}
         </div>
      </div>
    </div>
  );
};

export default Checklist;
