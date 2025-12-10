
import React, { useState, useEffect } from 'react';
import { VisitTemplate } from '../types';

interface TemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (template: VisitTemplate) => void;
  initialData?: VisitTemplate | null;
}

const TemplateModal: React.FC<TemplateModalProps> = ({ isOpen, onClose, onSave, initialData }) => {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📋');
  const [description, setDescription] = useState('');
  const [guidanceText, setGuidanceText] = useState('');
  const [prompt, setPrompt] = useState('');

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setIcon(initialData.icon);
      setDescription(initialData.description);
      setGuidanceText(initialData.guidance.join('\n'));
      setPrompt(initialData.prompt);
    } else {
      // Defaults for new template
      setName('');
      setIcon('📋');
      setDescription('');
      setGuidanceText('在此处添加引导问题...\n每行一个问题');
      setPrompt(`Structure the markdown as follows (Output in Chinese):
# 标题

## 小节 1
- 要点

## 小节 2
- 要点`);
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (!name.trim()) return;

    const newTemplate: VisitTemplate = {
      // Vital: Preserve ID if editing to allow modification of existing templates
      id: initialData?.id || crypto.randomUUID(),
      name,
      icon,
      description,
      guidance: guidanceText.split('\n').filter(line => line.trim() !== ''),
      prompt,
      isCustom: true
    };
    onSave(newTemplate);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 border-b flex justify-between items-center bg-gray-50">
          <h3 className="text-xl font-bold text-gray-900">
            {initialData ? '编辑模板' : '新建模板'}
          </h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">✕</button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-4 gap-4">
             <div className="col-span-3">
                <label className="block text-sm font-medium text-gray-700 mb-1">模板名称</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-primary focus:border-primary"
                  placeholder="例如：产品验收"
                />
             </div>
             <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">图标 (Emoji)</label>
                <input 
                  type="text" 
                  value={icon}
                  onChange={e => setIcon(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-center"
                  placeholder="📋"
                />
             </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">简短描述</label>
            <input 
              type="text" 
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-primary focus:border-primary"
              placeholder="这个模板用于什么场景？"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">引导问题 (Dashboard 提词器)</label>
            <p className="text-xs text-gray-500 mb-2">在录音时显示，帮助您不遗漏关键信息。每行一个问题。</p>
            <textarea 
              value={guidanceText}
              onChange={e => setGuidanceText(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-primary focus:border-primary h-24 font-mono text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">AI 结构提示词 (System Prompt)</label>
            <p className="text-xs text-gray-500 mb-2">定义 AI 如何整理笔记。建议使用 Markdown 格式示例。</p>
            <textarea 
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-primary focus:border-primary h-40 font-mono text-xs bg-gray-50"
            />
          </div>
        </div>

        <div className="p-4 border-t bg-gray-50 flex justify-end gap-3">
          <button 
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-lg font-medium transition-colors"
          >
            取消
          </button>
          <button 
            onClick={handleSave}
            disabled={!name.trim()}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-orange-600 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            保存模板
          </button>
        </div>
      </div>
    </div>
  );
};

export default TemplateModal;
