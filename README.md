
# Visinote.local

Visinote.local is an intelligent customer visit assistant that runs completely offline. It uses **OpenAI Whisper (Base)** for speech-to-text and **Ollama (Qwen:3b)** for generating structured minutes and checklist analysis.

## Prerequisites

1. **Node.js** (v18 or higher)
2. **Python** (3.9 or higher)
3. **Ollama**: Download from [ollama.com](https://ollama.com)
4. **FFmpeg**: Required for Whisper.
   - Mac: `brew install ffmpeg`
   - Windows: `winget install ffmpeg` or download binaries.
   - Linux: `sudo apt install ffmpeg`

## Installation

### 1. Setup Ollama (LLM)

1. Install Ollama.
2. Pull the Qwen 3B model (lightweight and capable):
   ```bash
   ollama pull qwen:3b
   ```
3. Start the Ollama server (usually runs automatically, or run `ollama serve`).

### 2. Setup Backend (Python)

The backend handles audio transcription and communicates with Ollama.

1. Navigate to the project root (where `server.py` is).
2. Create a virtual environment (optional but recommended):
   ```bash
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the server:
   ```bash
   python server.py
   ```
   *The server will start at `http://localhost:8000`.*
   *Note: On first run, it will download the Whisper Base model (~140MB).*

### 3. Setup Frontend (React)

1. Open a new terminal.
2. Install dependencies (assuming standard Vite/React setup):
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

## Usage

1. Open the web app (usually `http://localhost:5173`).
2. Click **"New Visit"** (新建拜访).
3. Hold **Spacebar** to speak. The audio is sent to the local Python backend for transcription.
4. The transcription appears in the left panel.
5. The local LLM (Qwen) automatically:
   - Updates the checklist coverage (TOC widget).
   - Generates structured minutes in the right panel.

## Troubleshooting

- **Microphone Error**: Ensure your browser has permission and the site is running on `localhost` or HTTPS.
- **Transcription Failed**: Check if `server.py` is running and FFmpeg is installed.
- **Generation Failed**: Ensure Ollama is running (`ollama serve`) and `qwen:3b` is pulled.

## License

MIT
