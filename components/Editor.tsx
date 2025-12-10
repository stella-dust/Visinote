
import React from 'react';

interface EditorProps {
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  title?: string;
}

const Editor: React.FC<EditorProps> = ({ value, onChange, readOnly = false, placeholder, title = "拜访纪要 (Markdown)" }) => {
  return (
    <div className="flex flex-col h-full bg-white relative">
      <div className="bg-white px-6 py-4 border-b border-gray-100 flex justify-between items-center flex-shrink-0">
        <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">{title}</span>
        {!readOnly && <span className="text-xs text-gray-400 font-medium bg-gray-50 px-2 py-0.5 rounded text-gray-500">Editable</span>}
      </div>
      <textarea
        className="flex-1 w-full p-6 md:p-8 pb-48 resize-none focus:outline-none font-mono text-sm md:text-base leading-loose text-gray-800 bg-white placeholder-gray-300"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        readOnly={readOnly}
        placeholder={placeholder || "# 您的笔记将显示在这里..."}
        spellCheck={false}
      />
    </div>
  );
};

export default Editor;
