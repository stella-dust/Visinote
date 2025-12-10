
import React, { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  stream: MediaStream | null;
  isRecording: boolean;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ stream, isRecording }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  useEffect(() => {
    // We keep the visualizer drawing even if not recording, but with zero data if not recording
    // actually, let's only process audio when recording to save CPU, or show flat line.
    if (!canvasRef.current) return;
    
    // Only set up context if we have a stream
    if (stream && !audioContextRef.current) {
         const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
         audioContextRef.current = audioContext;

         const analyser = audioContext.createAnalyser();
         analyser.fftSize = 256;
         analyserRef.current = analyser;

         const source = audioContext.createMediaStreamSource(stream);
         source.connect(analyser);
         sourceRef.current = source;
    }

    const canvas = canvasRef.current;
    const canvasCtx = canvas.getContext('2d');
    if (!canvasCtx) return;

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      
      const bufferLength = analyserRef.current ? analyserRef.current.frequencyBinCount : 128;
      const dataArray = new Uint8Array(bufferLength);
      
      if (isRecording && analyserRef.current) {
          analyserRef.current.getByteFrequencyData(dataArray);
      } else {
          dataArray.fill(0);
      }

      canvasCtx.clearRect(0, 0, canvas.width, canvas.height);

      const barWidth = (canvas.width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = dataArray[i] / 2;

        // Gradient color based on Granola orange
        canvasCtx.fillStyle = `rgba(255, 79, 0, ${barHeight / 100})`;
        
        // Center the bars vertically
        const y = (canvas.height - barHeight) / 2;
        
        if (barHeight > 0) {
            canvasCtx.beginPath();
            canvasCtx.roundRect(x, y, barWidth, barHeight, 5);
            canvasCtx.fill();
        }

        x += barWidth + 2;
      }
    };

    draw();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      // Don't close context here as stream persists across PTT sessions
    };
  }, [stream, isRecording]);

  return (
    <canvas 
      ref={canvasRef} 
      width={300} 
      height={80} 
      className="w-full h-full"
    />
  );
};

export default AudioVisualizer;
