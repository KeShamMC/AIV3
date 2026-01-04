import React, { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Plus, Trash2, X, MessageCircle } from 'lucide-react';
import { ChatSession } from './types';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string, e: React.MouseEvent) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  sessions,
  currentSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession
}) => {
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [isResizing, setIsResizing] = useState(false);

  const startResizing = useCallback(() => {
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => {
    setIsResizing(false);
  }, []);

  const resize = useCallback(
    (mouseMoveEvent: MouseEvent) => {
      if (isResizing) {
        const newWidth = Math.min(Math.max(mouseMoveEvent.clientX, 240), 480);
        setSidebarWidth(newWidth);
      }
    },
    [isResizing]
  );

  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', resize);
      window.addEventListener('mouseup', stopResizing);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    } else {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
      document.body.style.cursor = 'default';
      document.body.style.userSelect = 'auto';
    }

    return () => {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
    };
  }, [isResizing, resize, stopResizing]);

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden animate-fade-in"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside 
        className={`fixed md:relative inset-y-0 left-0 z-50 bg-[#171717] border-r border-white/5 flex flex-col transition-all duration-300 ease-in-out md:translate-x-0 ${
          isOpen ? 'translate-x-0 shadow-2xl shadow-black' : '-translate-x-full'
        }`}
        style={{ width: window.innerWidth >= 768 ? sidebarWidth : 280 }}
      >
        {/* Header */}
        <div className="p-4 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white font-semibold">
            {/* White/Black Logo */}
            <div className="bg-white text-black p-1 rounded-md">
              <MessageSquare size={16} fill="currentColor" />
            </div>
            <span>Chats</span>
          </div>
          <button 
            onClick={onClose} 
            className="md:hidden text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="p-4">
          <button
            onClick={onNewChat}
            className="w-full flex items-center justify-center gap-2 bg-transparent border border-gray-700 hover:bg-gray-800 text-white py-3 px-4 rounded-xl transition-all active:scale-95 group font-medium text-sm"
          >
            <Plus size={18} className="group-hover:rotate-90 transition-transform" />
            New Chat
          </button>
        </div>

        {/* Session List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 py-2 space-y-1">
          {sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-500 gap-3">
              <MessageCircle size={32} className="opacity-20" />
              <p className="text-xs">No chat history</p>
            </div>
          ) : (
            sessions.map((session) => (
              <div 
                key={session.id}
                onClick={() => onSelectSession(session.id)}
                className={`group relative flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all border ${
                  currentSessionId === session.id
                    ? 'bg-[#212121] border-white/5 text-white'
                    : 'bg-transparent border-transparent text-gray-400 hover:bg-[#212121] hover:text-gray-200'
                }`}
              >
                <MessageSquare size={16} className={`flex-shrink-0 ${currentSessionId === session.id ? 'text-white' : 'opacity-50'}`} />
                
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-medium truncate leading-tight">
                    {session.title || 'New Chat'}
                  </h3>
                  <span className="text-[10px] opacity-50 block mt-1">
                    {new Date(session.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {(currentSessionId === session.id || window.matchMedia('(hover: hover)').matches) && (
                  <button
                    onClick={(e) => onDeleteSession(session.id, e)}
                    className={`p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-0 group-hover:opacity-100 ${
                      currentSessionId === session.id ? 'opacity-100' : ''
                    }`}
                    title="Delete Chat"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer info */}
        <div className="p-4 border-t border-white/5 text-[10px] text-gray-600 text-center">
          MTVAi &copy; {new Date().getFullYear()}
        </div>

        {/* Resizer Handle (Desktop Only) */}
        <div 
          className="hidden md:flex absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary-600 transition-colors z-50 items-center justify-center opacity-0 hover:opacity-100"
          onMouseDown={startResizing}
        >
           <div className="w-[1px] h-full bg-primary-600/50"></div>
        </div>
      </aside>
    </>
  );
};