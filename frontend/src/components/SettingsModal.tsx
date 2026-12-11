import { useState } from 'react';
import { Settings, X, Key, Mic } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const [groqKey, setGroqKey] = useState(localStorage.getItem('groq_api_key') || '');
  const [elevenlabsKey, setElevenlabsKey] = useState(localStorage.getItem('elevenlabs_api_key') || '');
  const [sttProvider, setSttProvider] = useState(localStorage.getItem('stt_provider') || 'groq');

  if (!isOpen) return null;

  const handleSave = () => {
    if (groqKey) localStorage.setItem('groq_api_key', groqKey);
    else localStorage.removeItem('groq_api_key');
    if (elevenlabsKey) localStorage.setItem('elevenlabs_api_key', elevenlabsKey);
    else localStorage.removeItem('elevenlabs_api_key');
    localStorage.setItem('stt_provider', sttProvider);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Settings</h3>
              <p className="text-xs text-slate-400">Configure API keys and STT provider</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* STT Provider Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-indigo-400" />
              <span>Speech-to-Text Provider</span>
            </label>
            <select
              value={sttProvider}
              onChange={(e) => setSttProvider(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            >
              <option value="groq">Groq Whisper (Fast)</option>
              <option value="elevenlabs">ElevenLabs Scribe (Accurate)</option>
            </select>
            <p className="text-[11px] text-slate-500">
              {sttProvider === 'groq'
                ? 'Groq Whisper is fast and free for most use cases'
                : 'ElevenLabs Scribe offers higher accuracy for complex audio'}
            </p>
          </div>

          {/* Groq API Key */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-indigo-400" />
              <span>Groq API Key (AI Parser + STT)</span>
            </label>
            <input
              type="password"
              value={groqKey}
              onChange={(e) => setGroqKey(e.target.value)}
              placeholder="gsk_..."
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />
            <p className="text-[11px] text-slate-500">Get your key at console.groq.com</p>
          </div>

          {/* ElevenLabs API Key */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-purple-400" />
              <span>ElevenLabs API Key (STT)</span>
            </label>
            <input
              type="password"
              value={elevenlabsKey}
              onChange={(e) => setElevenlabsKey(e.target.value)}
              placeholder="sk_..."
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
            />
            <p className="text-[11px] text-slate-500">Get your key at elevenlabs.io</p>
          </div>

          {/* Info */}
          <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-800/40">
            <p className="text-xs text-indigo-300 font-semibold mb-1">How it works</p>
            <ul className="text-[11px] text-slate-400 space-y-1">
              <li>- Your voice is transcribed to text using the selected STT provider</li>
              <li>- Groq LLM extracts task details (title, date, time, priority, category)</li>
              <li>- Keys are stored only in your browser's localStorage</li>
            </ul>
          </div>
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center gap-3">
          <button onClick={onClose} className="flex-1 py-3 rounded-2xl border border-slate-800 text-slate-300 hover:bg-slate-800/80 font-semibold text-xs transition-colors">
            Cancel
          </button>
          <button onClick={handleSave} className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold text-xs shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-1.5 transition-all active:scale-95">
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
};
