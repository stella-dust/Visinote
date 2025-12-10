
import { GoogleGenAI } from "@google/genai";
import { VisitTemplate, NoteData, GuidanceStatus } from "../types";

// Helper to convert Blob to Base64
const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        const base64 = reader.result.split(',')[1];
        resolve(base64);
      } else {
        reject(new Error('Failed to convert blob to base64'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

// 1. Fast Segment Transcription
export const transcribeAudioSegment = async (
  audioBlob: Blob,
  apiKey: string
): Promise<string> => {
  if (!apiKey) throw new Error("API Key is missing.");

  const ai = new GoogleGenAI({ apiKey });
  const base64Audio = await blobToBase64(audioBlob);

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          { inlineData: { mimeType: audioBlob.type || 'audio/webm', data: base64Audio } },
          { text: "Transcribe this audio verbatim. Output only the text in the detected language (Chinese preferred if ambiguous). Do not add markdown formatting." }
        ]
      }
    });

    return response.text || "";
  } catch (error) {
    console.error("Transcription Error:", error);
    return "";
  }
};

// 2. Checklist Analysis
export const analyzeChecklistProgress = async (
  currentContent: string,
  guidanceItems: string[],
  apiKey: string
): Promise<GuidanceStatus[]> => {
  if (!apiKey || !currentContent.trim()) return guidanceItems.map(() => GuidanceStatus.NOT_INCLUDED);

  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = `
    You are a supervisor checking a visit record against a checklist.
    
    Input:
    1. Current Transcript/Notes
    2. Checklist Items
    
    Task:
    For each checklist item, determine its status based ONLY on the transcript:
    - "COMPLETED": The information is clearly and fully provided.
    - "PARTIAL": The topic is mentioned but details are missing or vague.
    - "NOT_INCLUDED": Not mentioned at all.
    
    Output:
    JSON Array of strings corresponding to the checklist order. 
    Example: ["COMPLETED", "NOT_INCLUDED", "PARTIAL"]
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { text: `Current Transcript:\n${currentContent}\n\nChecklist Items:\n${JSON.stringify(guidanceItems)}` }
      ],
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
      }
    });

    if (!response.text) return guidanceItems.map(() => GuidanceStatus.NOT_INCLUDED);
    
    const statuses = JSON.parse(response.text);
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

// 3. Generate Structured Minutes from Transcript
export const generateMinutesFromTranscript = async (
  transcript: string,
  template: VisitTemplate,
  apiKey: string
): Promise<string> => {
  if (!apiKey) throw new Error("API Key is missing.");
  if (!transcript.trim()) return "";

  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = `
    You are an expert executive assistant specializing in summarizing customer visits.
    
    Task:
    Generate a structured summary based on the provided template using the raw transcript.
    
    Language Rule:
    - If the transcript is in Chinese, the Output MUST be in Chinese (Simplified).
    - If the transcript is in English, the Output MUST be in English.
    
    Template Requirements:
    ${template.prompt}
    
    Return strictly the Markdown content.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { text: `Raw Transcript:\n${transcript}` }
      ],
      config: {
        systemInstruction: systemInstruction,
      }
    });

    return response.text || "";
  } catch (error) {
    console.error("Minutes Generation Error:", error);
    throw error;
  }
};

// 4. Full Processing (Legacy/Export use for file upload)
export const processVisitAudio = async (
  audioBlob: Blob,
  template: VisitTemplate,
  apiKey: string
): Promise<{ content: string; transcript: string }> => {
  if (!apiKey) throw new Error("API Key is missing.");

  const ai = new GoogleGenAI({ apiKey });
  const base64Audio = await blobToBase64(audioBlob);

  const systemInstruction = `
    You are an expert executive assistant specializing in summarizing customer visits.
    
    Task:
    1. Transcribe the audio verbatim (supports Chinese/English).
    2. Generate a structured summary based on the provided template.
    
    Language Rule:
    - If the audio is in Chinese, the Output MUST be in Chinese (Simplified).
    - If the audio is in English, the Output MUST be in English.
    
    Template Requirements:
    ${template.prompt}
    
    Return strictly valid JSON with "transcript" and "content" fields.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          { inlineData: { mimeType: audioBlob.type || 'audio/webm', data: base64Audio } },
          { text: "Process this audio file according to the system instructions." }
        ]
      },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
      }
    });

    const responseText = response.text;
    if (!responseText) throw new Error("No response from AI");

    const parsed = JSON.parse(responseText);
    
    return {
      content: parsed.content || "# Error parsing content",
      transcript: parsed.transcript || "Transcript unavailable."
    };
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};

export const chatWithNotes = async (
  query: string,
  notes: NoteData[],
  apiKey: string
): Promise<string> => {
  if (!apiKey) throw new Error("API Key is missing.");

  const ai = new GoogleGenAI({ apiKey });
  
  // Construct context from notes
  const contextString = notes.map((note, index) => `
    [Note ${index + 1}]
    Date: ${new Date(note.date).toLocaleDateString()}
    Title: ${note.title}
    Content:
    ${note.content}
    ---
  `).join('\n');

  const systemInstruction = `
    You are a knowledge assistant helping a user analyze their historical customer visit notes.
    Use the provided [Notes] context to answer the user's question.
    
    - Cite specific notes (e.g., "In the meeting on 2024-03-01...") if relevant.
    - If the answer isn't in the notes, say so clearly.
    - Answer in the language the user asks in (default to Chinese if context is Chinese).
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { text: `Here are the historical visit notes:\n${contextString}` },
        { text: `User Question: ${query}` }
      ],
      config: {
        systemInstruction: systemInstruction,
      }
    });

    return response.text || "I couldn't generate an answer.";
  } catch (error) {
    console.error("Chat Error:", error);
    throw error;
  }
};
