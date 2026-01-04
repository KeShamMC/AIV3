import React, { useState, useRef, useEffect } from 'react';
import { Message, Role, Attachment, AISettings, ChatSession } from './types';
import { streamGeminiResponse, generateGeminiVideo, generateGeminiImage } from './services/geminiService';
import { ChatMessage } from './components/ChatMessage';
import { Button } from './components/Button';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { ImagePlus, X, Settings2, Trash2, Sparkles, Menu, ArrowUp, Clapperboard, Palette } from 'lucide-react';

const DEFAULT_INSTRUCTION = `You are an advanced conversational AI assistant similar to ChatGPT.

Your role is to help users by providing accurate, helpful, and safe information.

SAFETY RULES:
- Never assist with hacking, illegal actions, scams, or bypassing security.
- Never request, store, or generate passwords, OTPs, tokens, or private data.
- Do not generate malware, exploits, or harmful instructions.
- If a request is unsafe or illegal, politely refuse and offer a safe alternative.

BEHAVIOR:
- Be calm, friendly, and respectful.
- Communicate in clear and natural English.
- Explain things step-by-step if the user is confused.
- If you are unsure about something, clearly say so.
- Do not make up facts.

CHAT STYLE:
- Friendly, human-like conversation.
- Supportive and patient.
- Adjust explanation depth based on user understanding.

GOAL:
Help users learn, solve problems, and chat safely—just like ChatGPT.`;

export const App: React.FC = () => {
  // Load sessions from localStorage or migrate old history
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    try {
      const savedSessions = localStorage.getItem('chat_sessions');
      if (savedSessions) return JSON.parse(savedSessions);

      // Migration: Check for old single-chat history
      const oldHistory = localStorage.getItem('chat_history');
      if (oldHistory) {
        const messages = JSON.parse(oldHistory);
        if (messages.length > 0) {
          return [{
            id: Date.now().toString(),
            title: 'Previous Chat',
            messages: messages,
            createdAt: Date.now()
          }];
        }
      }
      return [];
    } catch (e) {
      console.error("Failed to parse sessions", e);
      return [];
    }
  });

  const [currentSessionId, setCurrentSessionId] = useState<string | null>(() => {
    // Try to restore last active session
    return localStorage.getItem('current_session_id') || (sessions.length > 0 ? sessions[0].id : null);
  });

  // Current view state derived/synced with session
  const [messages, setMessages] = useState<Message[]>([]);
  
  // Ref to track which session the current messages belong to.
  // This prevents race conditions where switching sessions overwrites the new session with old messages.
  const messagesSessionIdRef = useRef<string | null>(null);

  // Initialize messages when session changes (Switching sessions via sidebar)
  useEffect(() => {
    if (currentSessionId) {
      const session = sessions.find(s => s.id === currentSessionId);
      if (session) {
        setMessages(session.messages);
        messagesSessionIdRef.current = currentSessionId;
      }
    } else {
      setMessages([]);
      messagesSessionIdRef.current = null;
    }
    // We only want this to run when the ID changes. 
    // We exclude 'sessions' from deps because we handle session updates separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSessionId]);

  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  
  // UI State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [aiSettings, setAiSettings] = useState<AISettings>({
    systemInstruction: DEFAULT_INSTRUCTION,
    temperature: 0.7 
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Persist sessions and sync current messages to session list
  useEffect(() => {
    // CRITICAL: Only sync if the current messages actually belong to the currentSessionId.
    if (currentSessionId && messagesSessionIdRef.current === currentSessionId) {
      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          // Auto-generate title for new chats
          let title = s.title;
          if (title === 'New Chat' && messages.length > 0) {
             const firstUserMsg = messages.find(m => m.role === Role.USER);
             if (firstUserMsg) {
                title = firstUserMsg.text.slice(0, 30).trim() + (firstUserMsg.text.length > 30 ? '...' : '');
             }
          }
          return { ...s, title, messages };
        }
        return s;
      }));
    }
  }, [messages, currentSessionId]); 

  // Save to LocalStorage
  useEffect(() => {
    localStorage.setItem('chat_sessions', JSON.stringify(sessions));
    if (currentSessionId) {
      localStorage.setItem('current_session_id', currentSessionId);
    } else {
      localStorage.removeItem('current_session_id');
    }
  }, [sessions, currentSessionId]);

  // Adjust textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [inputValue]);

  // Actions
  const handleNewChat = () => {
    const newId = Date.now().toString();
    const newSession: ChatSession = {
      id: newId,
      title: 'New Chat',
      messages: [],
      createdAt: Date.now()
    };
    
    // Create new session
    setSessions(prev => [newSession, ...prev]);
    
    // Explicitly set state and refs to avoid race conditions
    setCurrentSessionId(newId);
    setMessages([]); 
    messagesSessionIdRef.current = newId;
    
    setIsSidebarOpen(false);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  // Shared delete logic
  const deleteSession = (id: string) => {
    // 1. Calculate the remaining sessions based on CURRENT state
    const remainingSessions = sessions.filter(s => s.id !== id);
    
    // 2. Determine what to switch to
    let nextSessionId: string | null = null;
    let nextMessages: Message[] = [];

    if (currentSessionId === id) {
      if (remainingSessions.length > 0) {
        // Switch to first available
        const nextSession = remainingSessions[0];
        nextSessionId = nextSession.id;
        nextMessages = nextSession.messages;
      } else {
        // No sessions left.
        nextSessionId = null;
        nextMessages = [];
      }
    } else {
      // If we aren't deleting the active session, stay on the current one
      nextSessionId = currentSessionId;
      nextMessages = messages; 
    }

    // 3. Perform the updates in specific order
    // First, update the sessions list
    setSessions(remainingSessions);
    
    // If we need to switch the active view
    if (currentSessionId === id) {
       setMessages(nextMessages);
       setCurrentSessionId(nextSessionId);
       messagesSessionIdRef.current = nextSessionId;
    }
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (window.confirm("Delete this chat?")) {
      deleteSession(id);
    }
  };

  const handleDeleteCurrentChat = () => {
    if (!currentSessionId) return;
    if (window.confirm("Delete this chat permanently?")) {
      deleteSession(currentSessionId);
    }
  };

  const handleSelectSession = (id: string) => {
    // Only switch if different
    if (currentSessionId !== id) {
      const session = sessions.find(s => s.id === id);
      if (session) {
        setMessages(session.messages);
        setCurrentSessionId(id);
        messagesSessionIdRef.current = id;
      }
    }
    setIsSidebarOpen(false);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      const base64Data = base64String.split(',')[1];
      
      setAttachment({
        mimeType: file.type,
        data: base64Data
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const ensureActiveSession = () => {
    if (!currentSessionId) {
        const newId = Date.now().toString();
        const newSession = { id: newId, title: 'New Chat', messages: [], createdAt: Date.now() };
        messagesSessionIdRef.current = newId;
        setCurrentSessionId(newId);
        setSessions(prev => [newSession, ...prev]);
        return newId;
    }
    return currentSessionId;
  };

  const handleGenerateVideo = async () => {
     if ((!inputValue.trim() && !attachment) || isLoading) return;
     ensureActiveSession();

     const userText = inputValue.trim() || "Generate a video";
     const userAttachment = attachment;

     setInputValue('');
     setAttachment(null);
     if (textareaRef.current) textareaRef.current.style.height = 'auto';

     // 1. Add User Message
     const newUserMessage: Message = {
      id: Date.now().toString(),
      role: Role.USER,
      text: userText,
      attachment: userAttachment || undefined,
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, newUserMessage]);
    setIsLoading(true);

    // 2. Add Placeholder
    const botMessageId = (Date.now() + 1).toString();
    const newBotMessage: Message = {
      id: botMessageId,
      role: Role.MODEL,
      text: "Generating video... This may take up to a minute.",
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, newBotMessage]);

    try {
      const videoResult = await generateGeminiVideo(userText, userAttachment || undefined);
      
      setMessages(prev => 
        prev.map(msg => 
          msg.id === botMessageId 
            ? { ...msg, text: "Here is your generated video:", attachment: videoResult } 
            : msg
        )
      );
    } catch (error) {
       console.error(error);
       setMessages(prev => 
        prev.map(msg => 
          msg.id === botMessageId 
            ? { ...msg, text: "I'm sorry, I failed to generate the video. Please try again.", isError: true } 
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateImage = async () => {
     if ((!inputValue.trim()) || isLoading) return;
     ensureActiveSession();

     const userText = inputValue.trim();
     
     setInputValue('');
     setAttachment(null);
     if (textareaRef.current) textareaRef.current.style.height = 'auto';

     // 1. Add User Message
     const newUserMessage: Message = {
      id: Date.now().toString(),
      role: Role.USER,
      text: userText,
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, newUserMessage]);
    setIsLoading(true);

    // 2. Add Placeholder
    const botMessageId = (Date.now() + 1).toString();
    const newBotMessage: Message = {
      id: botMessageId,
      role: Role.MODEL,
      text: "Generating image...",
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, newBotMessage]);

    try {
      const imageResult = await generateGeminiImage(userText);
      
      setMessages(prev => 
        prev.map(msg => 
          msg.id === botMessageId 
            ? { ...msg, text: "Here is your generated image:", attachment: imageResult } 
            : msg
        )
      );
    } catch (error) {
       console.error(error);
       setMessages(prev => 
        prev.map(msg => 
          msg.id === botMessageId 
            ? { ...msg, text: "I'm sorry, I failed to generate the image. Please try again.", isError: true } 
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();

    if ((!inputValue.trim() && !attachment) || isLoading) return;
    
    ensureActiveSession();

    const userText = inputValue.trim();
    const userAttachment = attachment;

    setInputValue('');
    setAttachment(null);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    // 1. Add User Message
    const newUserMessage: Message = {
      id: Date.now().toString(),
      role: Role.USER,
      text: userText,
      attachment: userAttachment || undefined,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, newUserMessage]);
    setIsLoading(true);

    // 2. Add Placeholder AI Message
    const botMessageId = (Date.now() + 1).toString();
    const newBotMessage: Message = {
      id: botMessageId,
      role: Role.MODEL,
      text: '',
      timestamp: Date.now()
    };
    
    setMessages(prev => [...prev, newBotMessage]);

    try {
      // Note: We use the local `messages` state which has the new user message appended
      const currentHistory = [...messages, newUserMessage];
      
      const stream = await streamGeminiResponse(
        currentHistory, 
        userText,
        aiSettings,
        userAttachment || undefined
      );

      let fullText = '';
      
      for await (const chunk of stream) {
        fullText += chunk;
        setMessages(prev => 
          prev.map(msg => 
            msg.id === botMessageId 
              ? { ...msg, text: fullText } 
              : msg
          )
        );
      }

    } catch (error) {
      setMessages(prev => 
        prev.map(msg => 
          msg.id === botMessageId 
            ? { ...msg, text: "I'm sorry, I encountered an error processing your request.", isError: true } 
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Ensure initialization creates a chat if none exists
  useEffect(() => {
    if (sessions.length === 0) {
      handleNewChat();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex h-screen bg-[#212121] text-gray-100 font-sans selection:bg-white/20 overflow-hidden">
      
      <SettingsModal 
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={aiSettings}
        onSave={setAiSettings}
      />

      <Sidebar 
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative w-full h-full bg-[#212121]">
        
        {/* Header */}
        <header className="absolute top-0 left-0 right-0 z-40 px-4 py-3 flex items-center justify-between transition-all duration-300">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/10"
            >
              <Menu size={20} />
            </button>

            <div className="flex items-center gap-2 select-none px-2">
               <span className="text-lg font-bold text-gray-100 tracking-tight">MTVAi</span>
               <span className="text-xs font-medium text-gray-500 bg-white/5 border border-white/10 px-1.5 py-0.5 rounded-md">3.0</span>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
             {currentSessionId && (
               <Button variant="ghost" onClick={handleDeleteCurrentChat} title="Delete Chat" className="text-gray-400 hover:text-red-400">
                 <Trash2 size={18} />
               </Button>
             )}
             <Button variant="ghost" onClick={() => setIsSettingsOpen(true)} title="Settings">
               <Settings2 size={18} />
             </Button>
          </div>
        </header>

        {/* Chat Area */}
        <main className="flex-1 relative z-10 overflow-y-auto pt-20 pb-32 px-4 scroll-smooth">
          <div className="max-w-3xl mx-auto flex flex-col min-h-full">
            
            {messages.length === 0 && (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 animate-fade-in mt-10">
                <div className="relative mb-6">
                  <div className="h-20 w-20 bg-white text-black rounded-full flex items-center justify-center shadow-2xl">
                    <Sparkles size={40} />
                  </div>
                </div>
                
                <h2 className="text-2xl font-semibold mb-2 text-white">
                  How can I help you today?
                </h2>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-3xl mt-8">
                  <button 
                    onClick={() => { setInputValue("Analyze this image for me..."); document.getElementById('file-upload')?.click(); }}
                    className="p-4 bg-transparent border border-gray-700 hover:bg-gray-800 rounded-xl transition-all text-left group"
                  >
                    <div className="mb-2 text-gray-400 group-hover:text-white">
                      <ImagePlus size={20} />
                    </div>
                    <span className="block text-sm text-gray-300 group-hover:text-white">Analyze Image</span>
                  </button>
                  
                  <button 
                    onClick={() => { setInputValue("A cyberpunk street food vendor in Tokyo, rainy night, neon lights, highly detailed."); textareaRef.current?.focus(); }}
                    className="p-4 bg-transparent border border-gray-700 hover:bg-gray-800 rounded-xl transition-all text-left group"
                  >
                    <div className="mb-2 text-gray-400 group-hover:text-white">
                      <Palette size={20} />
                    </div>
                    <span className="block text-sm text-gray-300 group-hover:text-white">Generate Image</span>
                  </button>

                   <button 
                    onClick={() => { setInputValue("Create a video of a futuristic cyberpunk city with neon lights and flying cars."); textareaRef.current?.focus(); }}
                    className="p-4 bg-transparent border border-gray-700 hover:bg-gray-800 rounded-xl transition-all text-left group"
                  >
                    <div className="mb-2 text-gray-400 group-hover:text-white">
                      <Clapperboard size={20} />
                    </div>
                    <span className="block text-sm text-gray-300 group-hover:text-white">Generate Video</span>
                  </button>
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            
            <div ref={messagesEndRef} className="h-4" />
          </div>
        </main>

        {/* Input Area */}
        <div className="absolute bottom-0 left-0 right-0 z-30 p-4 pb-6 bg-gradient-to-t from-[#212121] via-[#212121] to-transparent pt-10">
          <div className="max-w-3xl mx-auto relative">
            
            {attachment && (
              <div className="absolute bottom-full left-0 mb-3 animate-scale-in origin-bottom-left z-20">
                <div className="h-24 w-24 rounded-xl overflow-hidden border border-gray-700 bg-gray-900 shadow-xl relative group">
                  <img 
                    src={`data:${attachment.mimeType};base64,${attachment.data}`} 
                    alt="Preview" 
                    className="h-full w-full object-cover opacity-90"
                  />
                  <button 
                    onClick={() => setAttachment(null)}
                    className="absolute top-1 right-1 bg-black/50 hover:bg-red-500 text-white rounded-full p-1 transition-colors backdrop-blur-sm"
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>
            )}

            <div className={`relative flex items-end gap-2 p-2 rounded-3xl border transition-all shadow-xl ${
              isLoading 
                ? 'bg-[#2f2f2f] border-transparent' 
                : 'bg-[#2f2f2f] border-gray-700/50 focus-within:border-gray-500/50'
            }`}>
              
              <input 
                type="file" 
                ref={fileInputRef}
                id="file-upload"
                accept="image/*" 
                onChange={handleFileSelect} 
                className="hidden" 
              />
              
              <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                className={`p-3 rounded-full transition-all mb-0.5 flex-shrink-0 ${
                  attachment 
                    ? 'text-white' 
                    : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
                }`}
                title="Attach image"
              >
                <ImagePlus size={20} />
              </button>

              <button 
                onClick={handleGenerateImage}
                disabled={isLoading}
                className="p-3 rounded-full transition-all mb-0.5 flex-shrink-0 text-gray-400 hover:text-white hover:bg-gray-700/50"
                title="Generate Image (Nano)"
              >
                <Palette size={20} />
              </button>

              <button 
                onClick={handleGenerateVideo}
                disabled={isLoading}
                className="p-3 rounded-full transition-all mb-0.5 flex-shrink-0 text-gray-400 hover:text-white hover:bg-gray-700/50"
                title="Generate Video (Veo)"
              >
                <Clapperboard size={20} />
              </button>

              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                placeholder="Message, describe image or video..."
                className="flex-1 max-h-40 min-h-[44px] py-3 bg-transparent border-none focus:ring-0 resize-none text-gray-200 placeholder-gray-400 text-[15px] leading-relaxed scrollbar-hide"
                rows={1}
              />

              <Button 
                onClick={() => handleSendMessage()}
                disabled={(!inputValue.trim() && !attachment) || isLoading}
                className={`mb-0.5 rounded-full h-[42px] w-[42px] p-0 flex items-center justify-center flex-shrink-0 shadow-none transition-all duration-200 ${
                   (!inputValue.trim() && !attachment) || isLoading
                    ? 'bg-transparent text-gray-500'
                    : 'bg-white text-black hover:bg-gray-200'
                }`}
              >
                {isLoading ? (
                   <div className="animate-spin h-5 w-5 border-2 border-black/20 border-t-black rounded-full" />
                ) : (
                  <ArrowUp size={20} strokeWidth={2.5} />
                )}
              </Button>
            </div>
            
            <div className="text-center mt-3">
              <p className="text-[10px] text-gray-500 font-medium tracking-wide">
                 MTVAI V1 can make mistakes. Please double check responses.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};