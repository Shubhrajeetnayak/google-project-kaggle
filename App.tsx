import React, { useState } from 'react';
import { Message, AppMode, Sender } from './types';
import ChatInterface from './components/ChatInterface';
import LiveSession from './components/LiveSession';
import { Heart, Activity, User, Phone, ShieldAlert, Sparkles } from 'lucide-react';

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [mode, setMode] = useState<AppMode>(AppMode.Chat);
  const [userName, setUserName] = useState<string>('');
  const [showCrisisModal, setShowCrisisModal] = useState(false);

  const handleEmergency = () => {
    setShowCrisisModal(true);
    setMode(AppMode.Crisis);
  };

  const handleEmotionDetected = (emotion: string) => {
    // Logic to update dashboard or trigger specific advice
    console.log("Detected emotion:", emotion);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row font-sans">
      
      {/* Crisis Modal */}
      {showCrisisModal && (
        <div className="fixed inset-0 z-50 bg-red-900/90 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-8 text-center shadow-2xl">
                <ShieldAlert className="w-16 h-16 text-red-600 mx-auto mb-4" />
                <h2 className="text-3xl font-bold text-slate-900 mb-4">Emergency Assistance</h2>
                <p className="text-lg text-slate-700 mb-6">
                    You seem to be going through a very hard time. Please connect with a human agent or emergency services immediately.
                </p>
                <div className="flex flex-col gap-3">
                    <a href="tel:911" className="bg-red-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-red-700 transition flex items-center justify-center gap-2">
                        <Phone /> Call Emergency Services (911)
                    </a>
                    <a href="tel:988" className="bg-blue-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-blue-700 transition flex items-center justify-center gap-2">
                        <Heart /> Call Suicide & Crisis Lifeline (988)
                    </a>
                    <button onClick={() => setShowCrisisModal(false)} className="text-slate-500 hover:text-slate-800 mt-4 text-sm underline">
                        I am safe, return to chat
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Sidebar Navigation */}
      <div className="w-full md:w-20 lg:w-64 bg-white border-r border-slate-100 flex flex-col items-center py-6 md:h-screen sticky top-0 z-20">
        <div className="mb-8 p-3 bg-purple-50 rounded-xl">
            <Sparkles className="w-8 h-8 text-purple-600" />
        </div>
        
        <nav className="flex md:flex-col gap-6 w-full px-4 items-center md:items-start">
            <button 
                onClick={() => setMode(AppMode.Chat)}
                className={`flex items-center gap-3 p-3 rounded-xl w-full transition ${mode === AppMode.Chat ? 'bg-purple-50 text-purple-700' : 'text-slate-400 hover:bg-slate-50'}`}
            >
                <Activity className="w-6 h-6" />
                <span className="hidden lg:block font-medium">Chat & Health</span>
            </button>

            <button 
                onClick={() => setMode(AppMode.Live)}
                className={`flex items-center gap-3 p-3 rounded-xl w-full transition ${mode === AppMode.Live ? 'bg-purple-50 text-purple-700' : 'text-slate-400 hover:bg-slate-50'}`}
            >
                <Heart className="w-6 h-6" />
                <span className="hidden lg:block font-medium">Live Companion</span>
            </button>

            <button 
                onClick={handleEmergency}
                className="flex items-center gap-3 p-3 rounded-xl w-full text-red-400 hover:bg-red-50 hover:text-red-600 transition mt-auto"
            >
                <ShieldAlert className="w-6 h-6" />
                <span className="hidden lg:block font-medium">Emergency</span>
            </button>
        </nav>
        
        <div className="mt-auto hidden lg:block px-6 w-full">
            <div className="bg-slate-50 p-4 rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                    <User className="w-4 h-4 text-slate-400" />
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Profile</span>
                </div>
                <p className="text-sm font-semibold text-slate-700 truncate">{userName || "Guest"}</p>
                <p className="text-xs text-slate-400">Analysis Active</p>
            </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 h-[calc(100vh-80px)] md:h-screen p-4 md:p-6 overflow-hidden">
         <header className="mb-4 flex justify-between items-center">
            <div>
                <h1 className="text-2xl font-bold text-slate-800">
                    {mode === AppMode.Chat ? 'Serenity Chat' : 'Live Interaction'}
                </h1>
                <p className="text-sm text-slate-400">
                    {mode === AppMode.Chat ? 'Emotional support & medical guidance' : 'Real-time voice & vision companion'}
                </p>
            </div>
            {mode === AppMode.Chat && (
                <div className="hidden sm:flex items-center gap-2 bg-green-50 text-green-700 px-3 py-1 rounded-full text-xs font-semibold">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                    Online & Listening
                </div>
            )}
         </header>

         <main className="h-full pb-10">
            {mode === AppMode.Chat && (
                <ChatInterface 
                    messages={messages} 
                    setMessages={setMessages} 
                    userName={userName}
                    setUserName={setUserName}
                    onEmergency={handleEmergency}
                />
            )}
            {mode === AppMode.Live && (
                <LiveSession 
                    onClose={() => setMode(AppMode.Chat)}
                    onEmotionDetected={handleEmotionDetected}
                    userName={userName}
                />
            )}
         </main>
      </div>
    </div>
  );
};

export default App;
