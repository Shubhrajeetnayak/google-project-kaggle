import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createBlob, decode, decodeAudioData, blobToBase64 } from '../utils/audioUtils';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Activity } from 'lucide-react';

interface LiveSessionProps {
  onClose: () => void;
  onEmotionDetected: (emotion: string) => void;
  userName?: string;
}

const LiveSession: React.FC<LiveSessionProps> = ({ onClose, onEmotionDetected, userName }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [status, setStatus] = useState("Initializing...");
  const [volume, setVolume] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sessionRef = useRef<any>(null); // To store live session
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Initialization
  useEffect(() => {
    let cleanup = () => {};

    const startSession = async () => {
      try {
        const apiKey = process.env.API_KEY || '';
        const ai = new GoogleGenAI({ apiKey });
        
        // Setup Audio Contexts
        const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        audioContextRef.current = outputAudioContext;

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        // Live API Connection
        const sessionPromise = ai.live.connect({
          model: 'gemini-2.5-flash-native-audio-preview-09-2025',
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: `You are Serenity, a sweet, visual and auditory companion. 
            The user's name is ${userName || 'Friend'}.
            Analyze the user's facial expressions and tone of voice.
            If they look sad, comfort them. If they look happy, celebrate with them.
            If you see danger or weapons, urge them to stay safe and seek help.
            Your voice is Kore.`,
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
            }
          },
          callbacks: {
            onopen: () => {
              setIsConnected(true);
              setStatus("Connected. I'm listening and watching.");

              // Audio Input Stream
              const source = inputAudioContext.createMediaStreamSource(stream);
              const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
              
              scriptProcessor.onaudioprocess = (e) => {
                if (!isMicOn) return; 
                // Visualizer volume logic
                const inputData = e.inputBuffer.getChannelData(0);
                let sum = 0;
                for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
                setVolume(Math.sqrt(sum / inputData.length) * 100);

                const pcmBlob = createBlob(inputData);
                sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
              };
              
              source.connect(scriptProcessor);
              scriptProcessor.connect(inputAudioContext.destination);
            },
            onmessage: async (message: LiveServerMessage) => {
              // Handle Audio Output
              const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
              if (base64Audio) {
                if (outputAudioContext.state === 'suspended') await outputAudioContext.resume();
                
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContext.currentTime);
                
                const audioBuffer = await decodeAudioData(
                  decode(base64Audio),
                  outputAudioContext,
                  24000,
                  1
                );
                
                const source = outputAudioContext.createBufferSource();
                source.buffer = audioBuffer;
                const gainNode = outputAudioContext.createGain();
                source.connect(gainNode);
                gainNode.connect(outputAudioContext.destination);

                source.addEventListener('ended', () => {
                   sourcesRef.current.delete(source);
                });
                
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourcesRef.current.add(source);
              }

              // Handle Interruption
              if (message.serverContent?.interrupted) {
                sourcesRef.current.forEach(src => src.stop());
                sourcesRef.current.clear();
                nextStartTimeRef.current = 0;
              }
            },
            onclose: () => {
              setStatus("Disconnected");
              setIsConnected(false);
            },
            onerror: (e) => {
              console.error(e);
              setStatus("Error connecting.");
            }
          }
        });

        sessionRef.current = sessionPromise;

        // Video Streaming Loop
        const videoInterval = setInterval(async () => {
           if (!isVideoOn || !videoRef.current || !canvasRef.current) return;
           
           const canvas = canvasRef.current;
           const video = videoRef.current;
           const ctx = canvas.getContext('2d');
           if (!ctx) return;

           canvas.width = video.videoWidth * 0.5; // Scale down for performance
           canvas.height = video.videoHeight * 0.5;
           ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
           
           canvas.toBlob(async (blob) => {
             if (blob) {
                const base64Data = await blobToBase64(blob);
                sessionPromise.then(session => {
                    session.sendRealtimeInput({
                        media: { data: base64Data, mimeType: 'image/jpeg' }
                    });
                });
             }
           }, 'image/jpeg', 0.6);

        }, 1000); // 1 FPS for video analysis is sufficient for emotion/context

        cleanup = () => {
            clearInterval(videoInterval);
            stream.getTracks().forEach(track => track.stop());
            inputAudioContext.close();
            outputAudioContext.close();
            sessionPromise.then(s => s.close());
        };

      } catch (err) {
        console.error("Setup error", err);
        setStatus("Failed to access camera/mic.");
      }
    };

    startSession();

    return () => cleanup();
  }, [userName]); // Only re-run if userName deeply changes, but practically run once

  return (
    <div className="flex flex-col h-full w-full bg-slate-900 rounded-xl overflow-hidden relative text-white">
      {/* Video Background */}
      <video 
        ref={videoRef} 
        autoPlay 
        playsInline 
        muted 
        className={`absolute inset-0 w-full h-full object-cover opacity-50 ${!isVideoOn ? 'hidden' : ''}`}
      />
      <canvas ref={canvasRef} className="hidden" />

      {/* Overlay UI */}
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-between p-8 bg-gradient-to-b from-black/60 via-transparent to-black/80">
        
        <div className="text-center">
            <h2 className="text-2xl font-light text-purple-200">Live Companion Mode</h2>
            <p className="text-sm text-gray-300 mt-2">{status}</p>
        </div>

        {/* Visualizer */}
        <div className="flex items-center justify-center h-32 w-full">
            <div 
                className="w-32 h-32 rounded-full bg-purple-500 blur-xl transition-all duration-75"
                style={{ transform: `scale(${1 + volume / 50})`, opacity: 0.6 + (volume/100) }}
            />
            <Activity className="absolute text-white/80 w-12 h-12" />
        </div>

        {/* Controls */}
        <div className="flex gap-6 items-center bg-black/40 backdrop-blur-md p-4 rounded-full border border-white/10">
            <button 
                onClick={() => setIsMicOn(!isMicOn)}
                className={`p-4 rounded-full transition ${isMicOn ? 'bg-white/10 hover:bg-white/20' : 'bg-red-500/80 hover:bg-red-600'}`}
            >
                {isMicOn ? <Mic /> : <MicOff />}
            </button>
            
            <button 
                onClick={onClose}
                className="p-6 rounded-full bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/20 transform hover:scale-105 transition"
            >
                <PhoneOff className="w-8 h-8 fill-current" />
            </button>

            <button 
                onClick={() => setIsVideoOn(!isVideoOn)}
                className={`p-4 rounded-full transition ${isVideoOn ? 'bg-white/10 hover:bg-white/20' : 'bg-red-500/80 hover:bg-red-600'}`}
            >
                {isVideoOn ? <Video /> : <VideoOff />}
            </button>
        </div>
      </div>
    </div>
  );
};

export default LiveSession;
