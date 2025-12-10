
export enum AppStatus {
  IDLE = 'IDLE',
  SESSION = 'SESSION', // Unified interactive session for Recording/Editing/Checklist
}

export enum AppView {
  CREATE = 'CREATE',
  HISTORY = 'HISTORY',
  CHAT = 'CHAT',
}

export enum GuidanceStatus {
  NOT_INCLUDED = 'NOT_INCLUDED',
  PARTIAL = 'PARTIAL',
  COMPLETED = 'COMPLETED',
}

export interface VisitTemplate {
  id: string;
  name: string;
  description: string;
  prompt: string;
  icon: string;
  guidance: string[];
  isCustom?: boolean;
}

export interface NoteData {
  id: string;
  title: string;
  date: string;
  content: string; // Markdown content
  transcript: string;
  templateId: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}
