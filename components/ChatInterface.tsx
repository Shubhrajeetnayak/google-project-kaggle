import React, { useState, useRef, useEffect } from 'react';
import { Message, Sender } from '../types';
import { analyzeTextAndReply, generateSpeech } from '../services/geminiService';
import { Send, Image as ImageIcon, Loader2, Volume2, Search, AlertCircle, BrainCircuit } from 'lucide-react';

interface ChatInterfaceProps {
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  userName: string;
  setUserName: (name: string) => void;
  onEmergency: () => void;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ messages, setMessages, userName, setUserName, onEmergency }) => {
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{data: string, mimeType: string} | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if ((!inputText.trim() && !selectedImage) || isLoading) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      text: inputText,
      sender: Sender.User,
      timestamp: new Date(),
      imageUrl: selectedImage ? `data:${selectedImage.mimeType};base64,${selectedImage.data}` : undefined
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    const currentImage = selectedImage;
    setSelectedImage(null);
    setIsLoading(true);

    try {
      // Check for user name update
      if (inputText.toLowerCase().includes("my name is")) {
        const namePart = inputText.split("is")[1].trim().split(" ")[0];
        setUserName(namePart);
      }

      const response = await analyzeTextAndReply(
          userMsg.text, 
          [], 
          currentImage ? { inlineData: currentImage } : undefined,
          isThinking // Pass thinking state
      );

      if (response.isCrisis) {
        onEmergency();
      }

      const botMsg: Message = {
        id: (Date.now() + 1).toString(),
        text: response.text,
        sender: Sender.Bot,
        timestamp: new Date(),
        groundingUrls: response.groundingUrls,
        isThinking: isThinking
      };

      setMessages(prev => [...prev, botMsg]);

      // Auto-generate speech for the sweet voice effect if not long text
      if (response.text.length < 300 && !response.isCrisis) {
          const audioData = await generateSpeech(response.text);
          if (audioData) {
              const audioUrl = `data:audio/mp3;base64,${audioData}`;
              const audio = new Audio(audioUrl);
              audio.play();
          }
      }

    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = (reader.result as string).split(',')[1];
        setSelectedImage({ data: base64String, mimeType: file.type });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
      
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-20">
            <p className="text-xl font-light mb-2">Hello, {userName || 'friend'}.</p>
            <p className="text-sm">I'm here to listen, guide, and help. How are you feeling today?</p>
          </div>
        )}
        
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.sender === Sender.User ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl p-4 ${
              msg.sender === Sender.User 
                ? 'bg-purple-100 text-purple-900 rounded-tr-none' 
                : 'bg-slate-50 border border-slate-100 text-slate-800 rounded-tl-none'
            }`}>
              
              {msg.imageUrl && (
                <img src={msg.imageUrl} alt="User upload" className="max-w-full h-48 object-cover rounded-lg mb-2" />
              )}
              
              <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
              
              {msg.groundingUrls && msg.groundingUrls.length > 0 && (
                 <div className="mt-3 pt-2 border-t border-slate-200">
                    <p className="text-xs font-semibold text-slate-500 mb-1">Sources:</p>
                    <div className="flex flex-wrap gap-2">
                        {msg.groundingUrls.map((url, i) => (
                            <a key={i} href={url.uri} target="_blank" rel="noreferrer" className="text-xs text-blue-500 hover:underline bg-blue-50 px-2 py-1 rounded">
                                {url.title}
                            </a>
                        ))}
                    </div>
                 </div>
              )}

              {msg.isThinking && msg.sender === Sender.Bot && (
                  <div className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                      <BrainCircuit size={12} />
                      <span>Deep thought processed</span>
                  </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
             <div className="bg-slate-50 rounded-2xl p-4 rounded-tl-none border border-slate-100 flex items-center gap-2">
                <Loader2 className="animate-spin h-4 w-4 text-purple-400" />
                <span className="text-sm text-slate-400">Serenity is thinking...</span>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-slate-50 border-t border-slate-100">
         {selectedImage && (
             <div className="mb-2 flex items-center gap-2 text-xs text-purple-600 bg-purple-50 p-2 rounded w-fit">
                 <ImageIcon size={14} /> Image attached
                 <button onClick={() => setSelectedImage(null)} className="ml-2 hover:text-purple-800">×</button>
             </div>
         )}
        <div className="flex items-center gap-2">
            <label className="p-2 text-slate-400 hover:text-purple-500 cursor-pointer transition">
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                <ImageIcon className="w-6 h-6" />
            </label>

            <button 
                onClick={() => setIsThinking(!isThinking)}
                className={`p-2 transition rounded-full ${isThinking ? 'text-blue-600 bg-blue-100' : 'text-slate-400 hover:text-blue-500'}`}
                title="Deep Thinking Mode"
            >
                <BrainCircuit className="w-6 h-6" />
            </button>

            <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Type your feelings, questions, or ask for help..."
                className="flex-1 bg-white border border-slate-200 rounded-full px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-100 focus:border-purple-300 transition"
            />
            
            <button 
                onClick={handleSendMessage}
                disabled={!inputText.trim() && !selectedImage}
                className="p-3 bg-purple-600 text-white rounded-full hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-md shadow-purple-200"
            >
                <Send className="w-5 h-5" />
            </button>
        </div>
        <div className="text-center mt-2">
            <p className="text-[10px] text-slate-400">
                I am an AI. Medical advice is for information only. Contact a doctor for emergencies.
            </p>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;
