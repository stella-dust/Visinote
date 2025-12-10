
import { VisitTemplate, NoteData, GuidanceStatus } from "../types";

const API_BASE_URL = "http://localhost:8000";

// Helper to convert Blob to File for FormData
const blobToFile = (blob: Blob, fileName: string): File => {
  return new File([blob], fileName, { type: blob.type });
};

// 1. Fast Segment Transcription (Local Whisper)
export const transcribeAudioSegment = async (
  audioBlob: Blob,
  _apiKey?: string // Deprecated, kept for signature compatibility
): Promise<string> => {
  const formData = new FormData();
  formData.append("file", blobToFile(audioBlob, "segment.webm"));

  try {
    const response = await fetch(`${API_BASE_URL}/transcribe`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) throw new Error("Transcription failed");
    const data = await response.json();
    return data.text || "";
  } catch (error) {
    console.error("Transcription Error:", error);
    return "";
  }
};

// 2. Checklist Analysis (Local Ollama - Qwen3)
export const analyzeChecklistProgress = async (
  currentContent: string,
  guidanceItems: string[],
  _apiKey?: string
): Promise<GuidanceStatus[]> => {
  if (!currentContent.trim()) return guidanceItems.map(() => GuidanceStatus.NOT_INCLUDED);

  // Qwen3 specific prompt for JSON
  const systemInstruction = `
    You are a supervisor checking a visit record.
    Output ONLY a JSON array of strings. No markdown. No explanation.
    
    Checklist: ${JSON.stringify(guidanceItems)}
    
    Analyze the transcript below. For each checklist item, return one of:
    "COMPLETED", "PARTIAL", "NOT_INCLUDED".
    
    Ensure the array length matches the checklist length.
  `;

  try {
    const response = await fetch(`${API_BASE_URL}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: `Transcript: ${currentContent}\n\n${systemInstruction}`,
        json_mode: true
      }),
    });

    if (!response.ok) throw new Error("Analysis failed");
    const data = await response.json();
    
    // Cleanup Qwen output if it includes markdown fences
    let cleanText = data.text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    const statuses = JSON.parse(cleanText);
    return statuses.map((s: string) => {
      if (s === 'COMPLETED') return GuidanceStatus.COMPLETED;
      if (s === 'PARTIAL') return GuidanceStatus.PARTIAL;
      return GuidanceStatus.NOT_INCLUDED;
    });

  } catch (error) {
    console.error("Analysis Error:", error);
    return guidanceItems.map(() => GuidanceStatus.NOT_INCLUDED);
  }
};

// 3. Generate Structured Minutes (Local Ollama - Qwen3)
export const generateMinutesFromTranscript = async (
  transcript: string,
  template: VisitTemplate,
  _apiKey?: string
): Promise<string> => {
  if (!transcript.trim()) return "";

  const prompt = `
    System: You are an expert assistant. Generate a structured summary in Markdown.
    
    Rules:
    1. If transcript is Chinese, output Chinese.
    2. If transcript is English, output English.
    3. Strictly follow the structure below.

    Structure Requirement:
    ${template.prompt}

    Transcript:
    ${transcript}
  `;

  try {
    const response = await fetch(`${API_BASE_URL}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });

    if (!response.ok) throw new Error("Generation failed");
    const data = await response.json();
    return data.text || "";
  } catch (error) {
    console.error("Minutes Generation Error:", error);
    throw error;
  }
};

// 4. Full Processing (File Upload)
export const processVisitAudio = async (
  audioBlob: Blob,
  template: VisitTemplate,
  _apiKey?: string
): Promise<{ content: string; transcript: string }> => {
  
  // 1. Transcribe first
  const transcript = await transcribeAudioSegment(audioBlob);
  
  if (!transcript) {
    throw new Error("Transcription failed");
  }

  // 2. Generate minutes
  const content = await generateMinutesFromTranscript(transcript, template);

  return { content, transcript };
};

export const chatWithNotes = async (
  query: string,
  notes: NoteData[],
  _apiKey?: string
): Promise<string> => {
  
  const contextString = notes.map((note, index) => `
    [Note ${index + 1}] Date: ${new Date(note.date).toLocaleDateString()}
    Title: ${note.title}
    Content: ${note.content}
  `).join('\n---\n');

  const prompt = `
    Context:
    ${contextString}

    User Question: ${query}

    Instruction:
    Answer the user's question based on the context above. 
    If the context doesn't contain the answer, say you don't know.
    Answer in the language of the user's question (Chinese/English).
  `;

  try {
    const response = await fetch(`${API_BASE_URL}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });

    const data = await response.json();
    return data.text || "Sorry, I couldn't generate an answer.";
  } catch (error) {
    console.error("Chat Error:", error);
    throw error;
  }
};
