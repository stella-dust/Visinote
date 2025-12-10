
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AppStatus, NoteData, VisitTemplate, AppView, GuidanceStatus } from './types';
import { VISIT_TEMPLATES } from './constants';
import { transcribeAudioSegment, analyzeChecklistProgress, processVisitAudio, generateMinutesFromTranscript } from './services/localService';
import AudioVisualizer from './components/AudioVisualizer';
import Editor from './components/Editor';
import HistoryView from './components/HistoryView';
import ChatInterface from './components/ChatInterface';
import TemplateModal from './components/TemplateModal';
import Checklist from './components/Checklist';

const App: React.FC = () => {
  // --- STATE ---
  const [view, setView] = useState<AppView>(AppView.CREATE);
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  
  // Templates
  const [templates, setTemplates] = useState<VisitTemplate[]>(VISIT_TEMPLATES);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(VISIT_TEMPLATES[0].id);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<VisitTemplate | null>(null);

  // Session Data
  const [noteData, setNoteData] = useState<NoteData | null>(null);
  const [checklistStatuses, setChecklistStatuses] = useState<GuidanceStatus[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingSegment, setIsProcessingSegment] = useState(false);
  const [isGeneratingMinutes, setIsGeneratingMinutes] = useState(false);
  
  // Media / Audio
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // Persistence
  const [savedNotes, setSavedNotes] = useState<NoteData[]>([]);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<Set<string>>(new Set());

  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const isSpacePressedRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoGenTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Derived
  const activeTemplate = templates.find(t => t.id === selectedTemplateId) || templates[0];

  // --- LIFECYCLE ---

  useEffect(() => {
    const saved = localStorage.getItem('visitNotes');
    if (saved) {
      try {
        setSavedNotes(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse notes", e);
      }
    }

    const savedTemplates = localStorage.getItem('customTemplates');
    if (savedTemplates) {
      try {
        const custom: VisitTemplate[] = JSON.parse(savedTemplates);
        // Merge defaults with custom overrides based on ID
        const templateMap = new Map(VISIT_TEMPLATES.map(t => [t.id, t]));
        custom.forEach(t => templateMap.set(t.id, t));
        
        setTemplates(Array.from(templateMap.values()));
      } catch (e) {
        console.error("Failed to parse custom templates", e);
        setTemplates(VISIT_TEMPLATES);
      }
    }
  }, []);

  // --- AUTO-GENERATION LOGIC ---
  useEffect(() => {
    if (status !== AppStatus.SESSION || !noteData?.transcript) return;

    // Clear existing timeout
    if (autoGenTimeoutRef.current) clearTimeout(autoGenTimeoutRef.current);

    // Set new timeout for 3 seconds of inactivity
    autoGenTimeoutRef.current = setTimeout(() => {
      if (noteData.transcript.trim().length > 10 && !isRecording && !isProcessingSegment) {
        handleGenerateMinutes(true); // Silent update
        if (activeTemplate) {
           analyzeChecklist(noteData.transcript, activeTemplate.guidance);
        }
      }
    }, 3000);

    return () => {
      if (autoGenTimeoutRef.current) clearTimeout(autoGenTimeoutRef.current);
    };
  }, [noteData?.transcript, isRecording, isProcessingSegment, activeTemplate]);


  // --- LOGIC: SESSION MANAGEMENT ---

  // 1. Enter Session Mode (Idle -> Session)
  const enterSessionMode = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setAudioStream(stream);

      const newNote: NoteData = {
        id: crypto.randomUUID(),
        title: `${activeTemplate.name.split(' (')[0]} - ${new Date().toLocaleDateString()}`,
        date: new Date().toISOString(),
        content: `# ${activeTemplate.name}\n\n(等待 AI 根据左侧日志生成...)`, // Structured Minutes Placeholder
        transcript: '', // Raw Log
        templateId: activeTemplate.id
      };
      
      setNoteData(newNote);
      setChecklistStatuses(activeTemplate.guidance.map(() => GuidanceStatus.NOT_INCLUDED));
      setStatus(AppStatus.SESSION);
      setView(AppView.CREATE);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setError("无法访问麦克风，请检查权限或确保本地后端已启动。");
    }
  };

  // 2. Start Segment Recording (Push)
  const startRecordingSegment = useCallback(() => {
    if (!audioStream || mediaRecorderRef.current?.state === 'recording') return;
    
    setIsRecording(true);
    chunksRef.current = [];
    
    const recorder = new MediaRecorder(audioStream, { mimeType: 'audio/webm' });
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.start();
  }, [audioStream]);

  // 3. Stop Segment & Process (Release)
  const stopRecordingSegment = useCallback(() => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;

    mediaRecorderRef.current.stop();
    setIsRecording(false);
    setIsProcessingSegment(true);

    mediaRecorderRef.current.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      chunksRef.current = [];

      try {
        const textSegment = await transcribeAudioSegment(blob);
        
        if (textSegment.trim()) {
          setNoteData(prev => {
            if (!prev) return null;
            // Append to TRANSCRIPT (Visit Log)
            const newTranscript = prev.transcript ? `${prev.transcript}\n\n${textSegment}` : textSegment;
            const updated = { ...prev, transcript: newTranscript };
            
            // Note: Checklist and Minutes update are handled by the useEffect watching `noteData.transcript`
            saveNoteToStorage(updated);
            return updated;
          });
        }
      } catch (err) {
        console.error("Segment processing failed", err);
        setError("语音转写失败，请检查本地后端是否运行 (localhost:8000)");
      } finally {
        setIsProcessingSegment(false);
      }
    };
  }, [activeTemplate, audioStream]);

  // 4. File Upload Logic
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      setError(null);

      // Use full process for uploaded files to get structure immediately
      const { content, transcript } = await processVisitAudio(file, activeTemplate);
      
      const newNote: NoteData = {
        id: crypto.randomUUID(),
        title: `${activeTemplate.name.split(' (')[0]} - ${new Date().toLocaleDateString()}`,
        date: new Date().toISOString(),
        content,
        transcript,
        templateId: activeTemplate.id
      };

      setNoteData(newNote);
      saveNoteToStorage(newNote);
      
      // Analyze against checklist
      analyzeChecklist(transcript, activeTemplate.guidance);
      
      // Initialize stream for subsequent voice edits if possible
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setAudioStream(stream);
      } catch (err) {
        console.warn("Microphone access denied after upload, voice features disabled.");
      }

      setStatus(AppStatus.SESSION);
      setView(AppView.CREATE);
    } catch (err) {
      console.error(err);
      setError("处理文件失败，请检查后端服务。");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const analyzeChecklist = async (content: string, guidance: string[]) => {
     try {
       const statuses = await analyzeChecklistProgress(content, guidance);
       setChecklistStatuses(statuses);
     } catch (e) {
       console.error("Checklist analysis failed", e);
     }
  };

  const handleGenerateMinutes = async (silent = false) => {
    if (!noteData || !noteData.transcript.trim()) return;
    
    // If it's a silent auto-update, don't show the full blocking spinner, but maybe a small indicator
    if (!silent) setIsGeneratingMinutes(true);
    
    try {
       // Use current template prompt
       const currentTemplate = templates.find(t => t.id === noteData.templateId) || activeTemplate;

       const minutes = await generateMinutesFromTranscript(noteData.transcript, currentTemplate);
       
       setNoteData(prev => {
         if (!prev) return null;
         const updated = { ...prev, content: minutes };
         saveNoteToStorage(updated);
         return updated;
       });
    } catch (e) {
      console.error(e);
      if (!silent) setError("生成纪要失败，请检查 Ollama 服务");
    } finally {
      if (!silent) setIsGeneratingMinutes(false);
    }
  };

  // --- KEYBOARD CONTROLS (PTT) ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (status !== AppStatus.SESSION) return;
      
      if (e.code === 'Space' && !e.repeat && !isSpacePressedRef.current) {
        if (document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') {
            e.preventDefault();
            isSpacePressedRef.current = true;
            startRecordingSegment();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (status !== AppStatus.SESSION) return;

      if (e.code === 'Space' && isSpacePressedRef.current) {
        if (document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') {
             e.preventDefault();
             isSpacePressedRef.current = false;
             stopRecordingSegment();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [status, startRecordingSegment, stopRecordingSegment]);

  // --- HELPERS ---
  const saveNoteToStorage = (note: NoteData) => {
    const updated = [note, ...savedNotes.filter(n => n.id !== note.id)];
    setSavedNotes(updated);
    localStorage.setItem('visitNotes', JSON.stringify(updated));
  };

  const handleDeleteNote = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('确定要删除这条记录吗？')) {
        const updated = savedNotes.filter(n => n.id !== id);
        setSavedNotes(updated);
        localStorage.setItem('visitNotes', JSON.stringify(updated));
        if (noteData?.id === id) handleNewVisit();
    }
  };

  const handleExport = () => {
    if (!noteData) return;
    const blob = new Blob([noteData.content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${noteData.title.replace(/\s+/g, '-').toLowerCase()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleNewVisit = () => {
    if (audioStream) {
      audioStream.getTracks().forEach(t => t.stop());
      setAudioStream(null);
    }
    setStatus(AppStatus.IDLE);
    setView(AppView.CREATE);
    setNoteData(null);
    setError(null);
  };

  const handleSaveTemplate = (template: VisitTemplate) => {
    // Ensure modified templates are marked as custom to enable persistence
    const templateToSave = { ...template, isCustom: true };
    
    // Check if ID exists in current templates
    const exists = templates.some(t => t.id === templateToSave.id);
    
    let newTemplates;
    if (exists) {
      newTemplates = templates.map(t => t.id === templateToSave.id ? templateToSave : t);
    } else {
      newTemplates = [...templates, templateToSave];
    }
    setTemplates(newTemplates);
    // If it was a new template (not selected), select it. If edited, keep selection logic simple.
    if (!exists) setSelectedTemplateId(templateToSave.id);
    
    // Save all custom templates (including modified built-ins)
    const customTemplates = newTemplates.filter(t => t.isCustom);
    localStorage.setItem('customTemplates', JSON.stringify(customTemplates));
    setEditingTemplate(null);
  };

  const handleDeleteTemplate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('确定要删除这个模板吗？')) {
      const newTemplates = templates.filter(t => t.id !== id);
      setTemplates(newTemplates);
      const customTemplates = newTemplates.filter(t => t.isCustom);
      localStorage.setItem('customTemplates', JSON.stringify(customTemplates));
      if (selectedTemplateId === id) setSelectedTemplateId(newTemplates[0].id);
    }
  };

  return (
    <div className="flex h-screen bg-surface font-sans text-gray-900">
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar border-r border-gray-200 flex flex-col hidden md:flex flex-shrink-0 z-20 shadow-[4px_0_24px_-12px_rgba(0,0,0,0.1)]">
        <div className="p-6 border-b border-gray-50/50">
           <h1 className="text-xl font-bold tracking-tight flex items-center gap-2 text-gray-900 cursor-pointer hover:opacity-80 transition-opacity" onClick={handleNewVisit}>
             <span className="w-7 h-7 bg-primary rounded-lg flex items-center justify-center text-white text-sm shadow-lg shadow-orange-500/30">V</span>
             <span className="font-bold">Visinote.local</span>
           </h1>
        </div>

        <nav className="p-4 flex-none space-y-3">
          <button 
            onClick={handleNewVisit}
            className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center gap-3
              ${view === AppView.CREATE && status === AppStatus.IDLE 
                ? 'bg-orange-50 text-primary ring-1 ring-orange-100 shadow-sm' 
                : 'bg-primary text-white hover:bg-orange-600 shadow-md shadow-orange-200'}`}
          >
            <span>💬</span> 新建拜访
          </button>
          <button 
             onClick={() => setView(AppView.HISTORY)}
             className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 flex items-center gap-3
               ${view === AppView.HISTORY 
                 ? 'bg-gray-100 text-gray-900' 
                 : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <span>✨</span> 拜访回顾
          </button>
        </nav>

        <div className="flex-1 overflow-y-auto px-4 pb-4">
           <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 mt-6 pl-2">最近记录</h3>
           <div className="space-y-1">
             {savedNotes.length === 0 && <p className="text-xs text-gray-400 italic pl-2">暂无记录</p>}
             {savedNotes.map(note => (
               <div 
                 key={note.id}
                 onClick={() => {
                   setNoteData(note);
                   setStatus(AppStatus.SESSION);
                   const tpl = templates.find(t => t.id === note.templateId);
                   
                   // BUG FIX: Reset checklist to not included FIRST, then analyze
                   if (tpl) {
                       setChecklistStatuses(tpl.guidance.map(() => GuidanceStatus.NOT_INCLUDED));
                       if (note.transcript) {
                           analyzeChecklist(note.transcript, tpl.guidance);
                       }
                   }
                   setView(AppView.CREATE);
                 }}
                 className={`group flex items-center justify-between p-2.5 rounded-lg text-sm cursor-pointer transition-all border
                   ${noteData?.id === note.id 
                     ? 'bg-white border-gray-200 shadow-sm text-gray-900' 
                     : 'border-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}
               >
                 <div className="truncate flex-1 pr-2">
                   <div className="truncate font-medium">{note.title || '未命名'}</div>
                   <div className="text-[10px] text-gray-400 mt-0.5">{new Date(note.date).toLocaleDateString()}</div>
                 </div>
                 <button 
                   onClick={(e) => handleDeleteNote(note.id, e)}
                   className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-50 hover:text-red-500 text-gray-300 rounded transition-all"
                   title="删除"
                 >
                   ✕
                 </button>
               </div>
             ))}
           </div>
        </div>

        {view === AppView.CREATE && status === AppStatus.IDLE && (
          <div className="p-4 border-t border-gray-100 bg-gray-50/50">
             <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">当前模板</span>
                <button 
                  onClick={() => { setIsTemplateModalOpen(true); setEditingTemplate(null); }}
                  className="text-xs text-primary font-medium hover:text-orange-700"
                >
                  新建模板
                </button>
             </div>
             
             <div className="flex flex-col gap-2 max-h-40 overflow-y-auto">
               {templates.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setSelectedTemplateId(t.id)}
                    className={`flex items-center gap-3 p-2 rounded-lg text-left text-sm transition-all border group
                      ${selectedTemplateId === t.id 
                        ? 'bg-white border-primary/20 ring-1 ring-primary/10 shadow-sm' 
                        : 'border-transparent hover:bg-white hover:border-gray-100 hover:shadow-sm'}`}
                  >
                    <span className="text-lg">{t.icon}</span>
                    <span className={`flex-1 truncate ${selectedTemplateId === t.id ? 'font-medium text-gray-900' : 'text-gray-600'}`}>
                      {t.name}
                    </span>
                    <div onClick={(e) => e.stopPropagation()} className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                       <span onClick={() => { setEditingTemplate(t); setIsTemplateModalOpen(true); }} className="cursor-pointer text-gray-400 hover:text-blue-500 p-1">✎</span>
                       {t.isCustom && (
                         <span onClick={(e) => handleDeleteTemplate(t.id, e)} className="cursor-pointer text-gray-400 hover:text-red-500 p-1">×</span>
                       )}
                    </div>
                  </button>
               ))}
             </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-white md:bg-gray-50/50">
        {/* Mobile Header */}
        <div className="md:hidden p-4 border-b bg-white flex justify-between items-center z-10 shadow-sm">
           <h1 className="font-bold text-gray-900 flex items-center gap-2">
             <span className="w-6 h-6 bg-primary rounded text-white flex items-center justify-center text-xs">V</span>
             VisitNote.local
           </h1>
           <button onClick={handleNewVisit} className="text-sm text-primary font-medium">新建</button>
        </div>

        {/* Dynamic Views */}
        <div className="flex-1 relative overflow-hidden flex flex-col">
          
          {/* HISTORY VIEW */}
          {view === AppView.HISTORY && (
            <HistoryView 
              notes={savedNotes} 
              selectedNoteIds={selectedHistoryIds}
              onToggleNote={(id) => {
                 const newSet = new Set(selectedHistoryIds);
                 if (newSet.has(id)) newSet.delete(id); else newSet.add(id);
                 setSelectedHistoryIds(newSet);
              }}
              onViewNote={(note) => {
                setNoteData(note);
                setStatus(AppStatus.SESSION);
                // Trigger Check for opened history note
                const tpl = templates.find(t => t.id === note.templateId);
                if (tpl) {
                     // RESET first
                     setChecklistStatuses(tpl.guidance.map(() => GuidanceStatus.NOT_INCLUDED));
                     if (note.transcript) {
                         analyzeChecklist(note.transcript, tpl.guidance);
                     }
                }
                setView(AppView.CREATE);
              }}
              onStartChat={() => setView(AppView.CHAT)}
            />
          )}

          {/* CHAT VIEW */}
          {view === AppView.CHAT && (
            <ChatInterface 
              selectedNotes={savedNotes.filter(n => selectedHistoryIds.has(n.id))}
              onClose={() => setView(AppView.HISTORY)}
            />
          )}

          {/* CREATE / SESSION VIEW */}
          {view === AppView.CREATE && (
            <div className={`h-full flex flex-col w-full transition-all duration-300 ${status === AppStatus.IDLE ? 'p-4 md:p-8 max-w-[1400px] mx-auto' : ''}`}>
              
              {error && (
                <div className="m-4 p-4 bg-red-50 text-red-600 rounded-xl text-sm border border-red-100 flex items-center justify-between shadow-sm animate-in slide-in-from-top-2 absolute top-0 left-0 right-0 z-50 max-w-lg mx-auto">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">⚠️</span>
                    <span>{error}</span>
                  </div>
                  <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 font-bold">&times;</button>
                </div>
              )}

              {/* IDLE: Landing Page */}
              {status === AppStatus.IDLE && (
                <div className="flex-1 flex flex-col items-center justify-center text-center space-y-10 animate-in fade-in duration-500">
                  <div className="space-y-4 max-w-lg">
                    <div className="w-24 h-24 bg-white rounded-3xl border border-gray-100 shadow-xl shadow-orange-100/50 flex items-center justify-center text-6xl mx-auto mb-6">
                      {activeTemplate.icon}
                    </div>
                    <h2 className="text-3xl font-bold text-gray-900 tracking-tight">{activeTemplate.name}</h2>
                    <p className="text-gray-500 text-lg leading-relaxed">{activeTemplate.description}</p>
                  </div>

                  <div className="flex flex-col items-center gap-5 w-full max-w-xs pt-4">
                    <button 
                      onClick={enterSessionMode}
                      className="w-full group relative flex items-center justify-center gap-3 bg-primary hover:bg-orange-600 text-white px-8 py-4 rounded-2xl text-lg font-semibold shadow-lg shadow-orange-500/30 transition-all hover:-translate-y-0.5 hover:shadow-orange-500/40 active:translate-y-0 active:shadow-sm"
                    >
                      进入拜访助手
                    </button>
                    
                    <div className="relative w-full text-center py-2">
                      <span className="bg-surface px-2 text-gray-400 text-xs font-medium uppercase tracking-widest relative z-10">或者</span>
                      <div className="absolute top-1/2 w-full h-px bg-gray-200 -z-0"></div>
                    </div>

                    <input 
                      type="file" 
                      accept="audio/*" 
                      className="hidden" 
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                    />
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="w-full py-3 px-6 bg-white border border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-700 rounded-2xl text-sm font-medium transition-all shadow-sm flex items-center justify-center gap-2"
                    >
                      {isUploading ? (
                        <span className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></span>
                      ) : (
                        <span>📂</span>
                      )}
                      {isUploading ? '处理中...' : '上传录音文件'}
                    </button>
                  </div>
                </div>
              )}

              {/* SESSION: Workspace (SPLIT SCREEN) */}
              {status === AppStatus.SESSION && noteData && (
                 <div className="flex flex-col h-full animate-in zoom-in-95 duration-300 bg-gray-50">
                    
                    {/* Header */}
                    <div className="flex justify-between items-center px-8 py-4 bg-transparent flex-shrink-0">
                       <input 
                         value={noteData.title}
                         onChange={(e) => {
                             const updated = { ...noteData, title: e.target.value };
                             setNoteData(updated);
                             saveNoteToStorage(updated);
                         }}
                         className="text-xl font-bold text-gray-900 bg-transparent border-none focus:ring-0 p-0 placeholder-gray-300 w-full max-w-md"
                         placeholder="拜访标题..."
                       />

                       <div className="flex gap-4 items-center">
                         {(isProcessingSegment || isGeneratingMinutes) && (
                           <div className="text-xs font-medium text-gray-500 flex items-center gap-2 bg-white px-3 py-1.5 rounded-full border border-gray-200 shadow-sm">
                               <span className="w-2 h-2 bg-primary rounded-full animate-pulse"></span>
                               <span>AI 整理中...</span>
                           </div>
                         )}
                         <button 
                            onClick={handleExport}
                            className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-black text-xs font-bold tracking-wide transition-all shadow-sm"
                         >
                            导出 Markdown
                         </button>
                       </div>
                    </div>

                    {/* Split Content Area */}
                    <div className="flex-1 flex flex-col md:flex-row min-h-0 px-6 pb-6 gap-6">
                       
                       {/* LEFT: Visit Log (Transcript + Integrated Checklist) */}
                       <div className="flex-1 flex flex-col min-h-0 bg-white rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden md:w-1/2">
                          {/* Transcript Editor Container */}
                          <div className="flex-1 relative flex flex-col min-h-0">
                                <Editor 
                                   title="拜访日志 (Log)"
                                   value={noteData.transcript} 
                                   onChange={(val) => {
                                       const updated = { ...noteData, transcript: val };
                                       setNoteData(updated);
                                       saveNoteToStorage(updated);
                                   }} 
                                   placeholder="# 原始录音转写记录 (自动更新)..."
                                />

                                {/* Floating Checklist (TOC Style) */}
                                <div className="absolute top-16 right-4 z-30 hidden md:block">
                                   <Checklist 
                                      items={activeTemplate.guidance}
                                      statuses={checklistStatuses}
                                   />
                                </div>

                                {/* PTT Controls Overlay */}
                                <div className="absolute bottom-8 left-0 right-0 flex flex-col items-center justify-center pointer-events-none z-20">
                                   <div className="pointer-events-auto relative flex flex-col items-center gap-4 group">
                                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-40 opacity-30 pointer-events-none overflow-hidden rounded-full blur-2xl">
                                          <AudioVisualizer stream={audioStream} isRecording={isRecording} />
                                      </div>

                                      <button
                                        onMouseDown={startRecordingSegment}
                                        onMouseUp={stopRecordingSegment}
                                        onMouseLeave={() => isRecording && stopRecordingSegment()}
                                        onTouchStart={(e) => { e.preventDefault(); startRecordingSegment(); }}
                                        onTouchEnd={(e) => { e.preventDefault(); stopRecordingSegment(); }}
                                        className={`
                                          w-16 h-16 rounded-full shadow-2xl flex items-center justify-center transition-all duration-200 select-none border-[4px]
                                          ${isRecording 
                                             ? 'bg-primary border-orange-200/50 scale-110 shadow-orange-500/40' 
                                             : 'bg-primary border-white hover:bg-orange-600 hover:scale-105 shadow-primary/30'
                                          }
                                        `}
                                      >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 text-white pointer-events-none">
                                          <path d="M8.25 4.5a3.75 3.75 0 117.5 0v8.25a3.75 3.75 0 11-7.5 0V4.5z" />
                                          <path d="M6 10.5a.75.75 0 01.75.75v1.5a5.25 5.25 0 1010.5 0v-1.5a.75.75 0 011.5 0v1.5a6.751 6.751 0 01-6 6.5v3.75a.75.75 0 01-1.5 0v-3.75a6.751 6.751 0 01-6-6.5v-1.5a.75.75 0 01.75-.75z" />
                                        </svg>
                                      </button>
                                      <div className={`
                                        px-3 py-1 bg-black/80 backdrop-blur-md text-white text-[10px] rounded-full font-medium select-none shadow-lg transition-all duration-300
                                        ${isRecording ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'}
                                      `}>
                                         {isRecording ? '松开结束' : '按住说话 (Space)'}
                                      </div>
                                   </div>
                                </div>
                          </div>
                       </div>

                       {/* RIGHT: Visit Minutes (Structured) */}
                       <div className="flex-1 flex flex-col min-h-0 bg-white rounded-2xl shadow-sm border border-gray-100 md:w-1/2">
                          <Editor 
                             title="拜访纪要 (Minutes)"
                             value={noteData.content} 
                             onChange={(val) => {
                                 const updated = { ...noteData, content: val };
                                 setNoteData(updated);
                                 saveNoteToStorage(updated);
                             }}
                             placeholder="# 结构化纪要 (AI 实时生成中)..."
                          />
                       </div>

                    </div>
                 </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Template Modal */}
      <TemplateModal 
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        onSave={handleSaveTemplate}
        initialData={editingTemplate}
      />
    </div>
  );
};

export default App;
