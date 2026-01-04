import React from 'react';
import { X, Sliders, Cpu, MessageSquareQuote } from 'lucide-react';
import { Button } from './Button';
import { AISettings } from './types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AISettings;
  onSave: (newSettings: AISettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, settings, onSave }) => {
  const [localSettings, setLocalSettings] = React.useState<AISettings>(settings);

  // Sync local state when modal opens
  React.useEffect(() => {
    setLocalSettings(settings);
  }, [settings, isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    onSave(localSettings);
    onClose();
  };

  const getRank = (temp: number) => {
    if (temp <= 0.3) return 'RANK E';
    if (temp <= 0.7) return 'RANK D';
    if (temp <= 1.0) return 'RANK C';
    if (temp <= 1.4) return 'RANK B';
    if (temp <= 1.7) return 'RANK A';
    return 'RANK S';
  };

  const getRankColor = (temp: number) => {
    if (temp <= 0.3) return 'text-gray-400';
    if (temp <= 0.7) return 'text-blue-400';
    if (temp <= 1.0) return 'text-green-400';
    if (temp <= 1.4) return 'text-yellow-400';
    if (temp <= 1.7) return 'text-orange-400';
    return 'text-purple-400 shadow-purple-500/50 drop-shadow-sm';
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass-panel w-full max-w-lg rounded-3xl shadow-2xl transform transition-all animate-scale-in flex flex-col max-h-[85vh] overflow-hidden ring-1 ring-white/10">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 bg-white/5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-600/20 rounded-lg">
              <Sliders size={20} className="text-primary-500" />
            </div>
            <h2 className="text-lg font-semibold text-white tracking-tight">AI Configuration</h2>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-2 rounded-full"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-8 overflow-y-auto custom-scrollbar">
          
          {/* System Instructions */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-200">
               <MessageSquareQuote size={16} className="text-gray-400" />
               <h3>System Persona</h3>
            </div>
            
            <div className="relative">
              <textarea
                value={localSettings.systemInstruction}
                onChange={(e) => setLocalSettings({ ...localSettings, systemInstruction: e.target.value })}
                className="w-full h-40 bg-gray-900/50 border border-white/10 rounded-2xl p-4 text-sm text-gray-200 focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 outline-none resize-none transition-all placeholder-gray-600 leading-relaxed"
                placeholder="Describe how the AI should behave..."
              />
              <div className="absolute bottom-3 right-3 text-[10px] text-gray-600 bg-gray-900/80 px-2 py-1 rounded-md border border-white/5">
                Instruction
              </div>
            </div>
            <p className="text-xs text-gray-500 px-1">
              Define specific rules, tones, or expertise for the model to follow.
            </p>
          </div>

          {/* Temperature / Creativity */}
          <div className="space-y-5">
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-200">
                  <Cpu size={16} className="text-gray-400" />
                  <h3>Hunter Rank (Creativity)</h3>
                </div>
                <div className={`text-xs font-mono font-bold bg-gray-900 px-3 py-1.5 rounded-lg border border-white/10 flex items-center gap-2 ${getRankColor(localSettings.temperature)}`}>
                  <span>{getRank(localSettings.temperature)}</span>
                  <span className="text-gray-600">|</span>
                  <span className="text-gray-400">{localSettings.temperature.toFixed(1)}</span>
                </div>
             </div>

            <div className="relative pt-1 pb-6">
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={localSettings.temperature}
                onChange={(e) => setLocalSettings({ ...localSettings, temperature: parseFloat(e.target.value) })}
                className="w-full h-1.5 bg-gray-800 rounded-full appearance-none cursor-pointer accent-white hover:accent-gray-200"
              />
              <div className="absolute top-6 w-full flex justify-between text-[10px] font-bold text-gray-600 uppercase tracking-widest px-1">
                <span>E</span>
                <span>D</span>
                <span>C</span>
                <span>B</span>
                <span>A</span>
                <span className="text-purple-400">S</span>
              </div>
            </div>
            
            <p className="text-xs text-gray-500 px-1">
               Adjust the Hunter Rank to control the AI's creativity variance. Rank S provides maximum creative output.
            </p>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-5 border-t border-white/5 flex justify-end gap-3 bg-gray-900/40">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} className="shadow-none">
            Save Changes
          </Button>
        </div>

      </div>
    </div>
  );
};