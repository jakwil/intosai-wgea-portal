
import React, { useState, useRef, useEffect } from 'react';
import { Language, AiMode, WGEARecord, ChatLogItem } from '../types';
import { translations } from '../translations';
import { getGeminiResponse, AttachmentData } from '../services/geminiService';

interface ChatViewProps {
  lang: Language;
  mode: AiMode;
  onClose: () => void;
  records: WGEARecord[];
  trainingDocUrl?: string;
}

const ChatView: React.FC<ChatViewProps> = ({ lang, mode, onClose, records, trainingDocUrl }) => {
  const t = translations[lang];
  const [messages, setMessages] = useState<ChatLogItem[]>([
    {
      id: 'welcome',
      timestamp: new Date().toLocaleTimeString(),
      sender: 'ai',
      message: mode === 'visual' ? t.chatWelcomeVisual : 
               mode === 'anomaly' ? t.chatWelcomeAnomaly : 
               mode === 'assistant' ? t.chatWelcomeAssistant : t.chatWelcome
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachment, setAttachment] = useState<AttachmentData | undefined>(undefined);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (textOverride?: string) => {
    const textToSend = textOverride || input;
    if ((!textToSend.trim() && !attachment) || isLoading) return;

    const userMsg: ChatLogItem = {
      id: Date.now().toString(),
      timestamp: new Date().toLocaleTimeString(),
      sender: 'user',
      message: textToSend,
      evidenceUrl: attachment ? (attachment.mimeType.startsWith('image/') ? attachment.data : undefined) : undefined
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const responseText = await getGeminiResponse(
        userMsg.message, 
        records, 
        lang, 
        attachment,
        trainingDocUrl
      );
      
      const aiMsg: ChatLogItem = {
        id: (Date.now() + 1).toString(),
        timestamp: new Date().toLocaleTimeString(),
        sender: 'ai',
        message: responseText
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
      setAttachment(undefined);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      
      reader.onload = (event) => {
         const base64String = event.target?.result as string;
         const base64Data = base64String.split(',')[1];
         
         setAttachment({
           mimeType: file.type,
           data: base64Data,
           name: file.name
         });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="fixed bottom-24 right-6 w-80 h-[425px] bg-slate-900 rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-cyan-500/30 z-50 animate-in slide-in-from-bottom-10 fade-in duration-300">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 p-4 text-cyan-50 flex items-center justify-between shadow-lg border-b border-cyan-500/30 relative z-10">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-full flex items-center justify-center bg-cyan-950 border border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.5)] overflow-hidden relative">
            <div className="absolute inset-0 bg-cyan-400 opacity-20 animate-pulse"></div>
            <i className={`fa-solid ${mode === 'visual' ? 'fa-eye' : mode === 'anomaly' ? 'fa-chart-line' : 'fa-robot'} text-cyan-300 text-sm`}></i>
          </div>
          <div>
            <h3 className="font-black text-[11px] leading-tight tracking-widest text-white uppercase">
                WGEA AI Assistant
            </h3>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse shadow-[0_0_5px_rgba(34,211,238,1)]"></span>
              <span className="text-[8px] text-cyan-300/70 font-bold uppercase tracking-widest">Active Link</span>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 hover:bg-rose-500 hover:text-white text-cyan-400 transition-all flex items-center justify-center border border-white/10">
            <i className="fa-solid fa-xmark text-sm"></i>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-900 custom-scrollbar relative">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-5 pointer-events-none"></div>
        
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-4 rounded-2xl text-[12px] leading-relaxed shadow-lg ${
              msg.sender === 'user' 
                ? 'bg-cyan-700 text-white rounded-tr-none border border-cyan-600' 
                : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-tl-none'
            }`}>
              {msg.evidenceUrl && (
                  <div className="mb-3 rounded-xl overflow-hidden border border-white/20 shadow-md">
                     <img src={`data:${attachment?.mimeType || 'image/jpeg'};base64,${msg.evidenceUrl}`} alt="Evidence" className="w-full h-auto object-cover" />
                  </div>
              )}
              <div className="whitespace-pre-wrap font-medium">{msg.message}</div>
              <div className={`text-[8px] mt-2 text-right opacity-50 font-bold ${msg.sender === 'user' ? 'text-white' : 'text-slate-400'}`}>
                {msg.timestamp}
              </div>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
             <div className="bg-slate-800 p-4 rounded-2xl rounded-tl-none border border-slate-700 flex gap-3 items-center">
                <span className="text-[10px] text-cyan-400 font-black animate-pulse uppercase tracking-widest">AI Providing Information...</span>
                <div className="flex gap-1">
                    <div className="w-1 h-1 bg-cyan-500 rounded-full animate-bounce" style={{animationDelay: '0s'}}></div>
                    <div className="w-1 h-1 bg-cyan-500 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                </div>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-slate-800 border-t border-cyan-900/50 relative z-10">
         {attachment && (
             <div className="absolute bottom-full left-0 w-full bg-slate-900/95 backdrop-blur-md p-3 flex justify-between items-center border-t border-cyan-500/30 px-4 animate-in slide-in-from-bottom-2">
                 <span className="text-[10px] text-cyan-400 font-bold truncate max-w-[80%] flex items-center gap-2">
                    <i className="fa-solid fa-paperclip"></i> {attachment.name}
                 </span>
                 <button onClick={() => setAttachment(undefined)} className="text-rose-500 hover:text-rose-400 transition-colors p-1"><i className="fa-solid fa-times-circle text-sm"></i></button>
             </div>
         )}
         <div className="flex items-end gap-3">
            <button onClick={() => fileInputRef.current?.click()} className="w-10 h-10 rounded-2xl bg-slate-700 text-cyan-400 hover:bg-cyan-600 hover:text-white transition-all flex items-center justify-center shrink-0 border border-slate-600 shadow-md">
                <i className="fa-solid fa-camera text-sm"></i>
            </button>
            <input type="file" ref={fileInputRef} className="hidden" accept="image/*,.pdf,.doc,.docx" onChange={handleFileSelect} />
            <div className="flex-1 relative">
                <textarea 
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={t.chatPlaceholder}
                    className="w-full bg-slate-900 text-white border border-slate-700 rounded-2xl py-3 pl-4 pr-4 text-[12px] focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 resize-none h-11 min-h-[44px] max-h-32 custom-scrollbar shadow-inner"
                    rows={1}
                />
            </div>
            <button 
                onClick={() => handleSendMessage()}
                disabled={isLoading || (!input.trim() && !attachment)}
                className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-600 to-blue-700 text-white shadow-xl shadow-cyan-950/50 hover:scale-105 transition-all flex items-center justify-center shrink-0 disabled:opacity-40 disabled:grayscale"
            >
                <i className="fa-solid fa-paper-plane text-xs"></i>
            </button>
         </div>
      </div>
    </div>
  );
};

export default ChatView;
