import React, { useState } from 'react';
import { Message, Role } from './types';
import { User, Sparkles, AlertCircle, Copy, Check } from 'lucide-react';

interface ChatMessageProps {
  message: Message;
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code:', err);
    }
  };

  return (
    <div className="rounded-md overflow-hidden my-4 border border-white/10 bg-black w-full font-sans shadow-lg group">
      {/* Code Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#2d2d2d] text-gray-200 border-b border-white/10 select-none">
        <span className="text-xs font-medium text-gray-300 lowercase font-mono">
          {language || 'code'}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 text-xs font-medium text-gray-300 hover:text-white transition-colors cursor-pointer bg-transparent hover:bg-white/10 px-2 py-1 rounded-md"
        >
          {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          <span>{copied ? 'Copied!' : 'Copy code'}</span>
        </button>
      </div>
      
      {/* Code Body */}
      <div className="p-4 overflow-x-auto custom-scrollbar bg-black text-gray-100">
        <pre className="font-mono text-sm leading-relaxed min-w-full">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
};

export const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  const isUser = message.role === Role.USER;

  // Only animate if the message is very new (created within the last 1 second).
  // This prevents the entire chat history from sliding in when switching sessions.
  const [shouldAnimate] = useState(() => {
    const isNew = Date.now() - message.timestamp < 1000;
    return isNew;
  });

  // Function to parse text and detect code blocks and Headers
  const renderContent = (text: string) => {
    // Regex to split by markdown code blocks
    const parts = text.split(/(```[\s\S]*?```)/g);

    return parts.map((part, index) => {
      // Check if this part is a code block
      if (part.startsWith('```')) {
        let content = part.slice(3); // Remove leading ```
        if (content.endsWith('```')) {
            content = content.slice(0, -3); // Remove trailing ```
        }
        
        let language = '';
        const firstNewlineIndex = content.indexOf('\n');
        
        if (firstNewlineIndex !== -1) {
            const firstLine = content.slice(0, firstNewlineIndex).trim();
            if (/^[a-zA-Z0-9+\-#.]+$/.test(firstLine)) {
                language = firstLine;
                content = content.slice(firstNewlineIndex + 1);
            }
        }
        
        content = content.replace(/^\n/, '');
        return <CodeBlock key={index} language={language} code={content} />;
      }
      
      if (!part) return null;

      const textSegments = part.split(/(####\s+[^\n]+)/g);

      return (
        <div key={index} className="whitespace-pre-wrap break-words mb-2 last:mb-0">
          {textSegments.map((segment, i) => {
            if (segment.startsWith('#### ')) {
               return (
                 <div key={i} className="text-sm font-bold text-gray-200 mt-6 mb-2 font-mono flex items-center gap-2 border-b border-white/10 pb-1">
                   <span className="opacity-50">#</span>
                   {segment.replace('#### ', '')}
                 </div>
               );
            }
            return <span key={i}>{segment}</span>;
          })}
        </div>
      );
    });
  };

  const animationClass = shouldAnimate 
    ? (isUser ? 'animate-slide-in-right' : 'animate-slide-in-left')
    : '';

  return (
    <div className={`flex w-full mb-8 ${isUser ? 'justify-end' : 'justify-start'} ${animationClass}`}>
      <div className={`flex max-w-[95%] md:max-w-[85%] ${isUser ? 'flex-row-reverse' : 'flex-row'} gap-4 group`}>
        
        {/* Avatar */}
        <div className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center border border-white/10 ${
          isUser 
            ? 'bg-[#343541]' 
            : 'bg-white text-black'
        }`}>
          {isUser ? (
            <User size={16} className="text-gray-300" /> 
          ) : (
            <Sparkles size={16} className="text-black" />
          )}
        </div>

        {/* Content Bubble */}
        <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} min-w-0 flex-1`}>
          <div className="flex items-center gap-2 mb-1 opacity-0 group-hover:opacity-100 transition-opacity px-1">
             <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">
               {isUser ? 'You' : 'MTVAi'}
             </span>
             <span className="text-[10px] text-gray-600">
                {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
             </span>
          </div>

          <div className={`relative px-5 py-3.5 text-[15px] leading-7 shadow-sm w-full ${
            isUser 
              ? 'bg-[#2f2f2f] text-gray-100 rounded-2xl rounded-tr-sm' 
              : message.isError 
                ? 'bg-red-500/10 border border-red-500/20 text-red-200 rounded-2xl rounded-tl-sm'
                : 'bg-transparent text-gray-200 pl-0 pt-0' 
          }`}>
            
            {/* Attachment Display (Image or Video) */}
            {message.attachment && (
              <div className="mb-4 rounded-xl overflow-hidden border border-white/10 shadow-md inline-block max-w-full">
                {message.attachment.mimeType.startsWith('video/') ? (
                  <video 
                    controls 
                    autoPlay 
                    loop 
                    muted 
                    className="max-w-full max-h-[400px] object-cover bg-black"
                  >
                    <source 
                      src={`data:${message.attachment.mimeType};base64,${message.attachment.data}`} 
                      type={message.attachment.mimeType} 
                    />
                    Your browser does not support the video tag.
                  </video>
                ) : (
                  <img 
                    src={`data:${message.attachment.mimeType};base64,${message.attachment.data}`} 
                    alt="Attachment" 
                    className="max-w-full max-h-[300px] object-cover"
                  />
                )}
              </div>
            )}

            {/* Message Content */}
            {message.text ? (
               <div className="w-full">
                 {isUser ? <div className="whitespace-pre-wrap">{message.text}</div> : renderContent(message.text)}
               </div>
            ) : (
              <div className="flex items-center gap-2 text-gray-500 italic">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-20"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-white/50"></span>
                </span>
                Thinking...
              </div>
            )}

            {message.isError && (
               <div className="flex items-center gap-2 mt-3 text-xs font-semibold text-red-400 bg-red-950/30 p-2 rounded-lg border border-red-900/50">
                 <AlertCircle size={14} />
                 <span>Failed to generate response</span>
               </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};