import React from 'react';
import { VisitTemplate } from '../types';

interface TemplateCardProps {
  template: VisitTemplate;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

const TemplateCard: React.FC<TemplateCardProps> = ({ template, isSelected, onSelect }) => {
  return (
    <button
      onClick={() => onSelect(template.id)}
      className={`
        relative group flex flex-col items-start p-4 rounded-xl border-2 transition-all duration-200 text-left w-full
        ${isSelected 
          ? 'border-primary bg-orange-50/50 shadow-sm' 
          : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50 bg-white'
        }
      `}
    >
      <div className="flex items-center gap-3 mb-2">
        <span className="text-2xl">{template.icon}</span>
        <span className={`font-semibold ${isSelected ? 'text-primary' : 'text-gray-900'}`}>
          {template.name}
        </span>
      </div>
      <p className="text-sm text-gray-500 line-clamp-2">
        {template.description}
      </p>
      
      {isSelected && (
        <div className="absolute top-4 right-4 h-2 w-2 rounded-full bg-primary" />
      )}
    </button>
  );
};

export default TemplateCard;
