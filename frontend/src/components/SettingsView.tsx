import React, { useState } from 'react';
import { Key, Download, Upload, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import type { Task, AuthUser } from '../types/task';

interface SettingsViewProps {
  user: AuthUser;
  tasks: Task[];
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ user, tasks, onLogout }) => {
  const [groqKey, setGroqKey] = useState(localStorage.getItem('groq_api_key') || '');
  const [saved, setSaved] = useState(false);

  const handleSaveKey = () => {
    if (groqKey) localStorage.setItem('groq_api_key', groqKey);
    else localStorage.removeItem('groq_api_key');
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleExport = () => {
    const data = JSON.stringify(tasks, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaanilink-tasks-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target?.result as string);
          if (Array.isArray(data)) {
            localStorage.setItem('vaanilink_imported_tasks', JSON.stringify(data));
            alert(`Imported ${data.length} tasks. Refresh to see them.`);
          }
        } catch {
          alert('Invalid JSON file');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const handleClearData = () => {
    if (confirm('This will clear all local data. Continue?')) {
      localStorage.clear();
      window.location.reload();
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-lg shadow-lime-500/5">
        <h3 className="text-sm font-bold text-lime-900 mb-3">Your Profile</h3>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-md" style={{ backgroundColor: user.color }}>
            {user.name.charAt(0)}
          </div>
          <div>
            <p className="text-sm font-semibold text-lime-900">{user.name}</p>
            <p className="text-xs text-lime-600 capitalize">{user.role}</p>
          </div>
        </div>
      </div>

      <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-lg shadow-lime-500/5">
        <h3 className="text-sm font-bold text-lime-900 mb-3 flex items-center gap-2">
          <Key className="w-4 h-4 text-green-600" />
          Groq API Key
        </h3>
        <input
          type="password"
          value={groqKey}
          onChange={(e) => setGroqKey(e.target.value)}
          placeholder="gsk_..."
          className="w-full bg-white/80 border border-lime-200 rounded-xl px-4 py-3 text-sm text-lime-900 placeholder-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-400"
        />
        <p className="text-[11px] text-lime-600 mt-2">Get your key at console.groq.com</p>
        <button onClick={handleSaveKey} className="mt-3 px-4 py-2 rounded-xl bg-lime-500 hover:bg-lime-600 text-white text-sm font-medium transition-colors">
          {saved ? 'Saved!' : 'Save Key'}
        </button>
      </div>

      <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-lg shadow-lime-500/5">
        <h3 className="text-sm font-bold text-lime-900 mb-3">Data</h3>
        <div className="flex gap-2">
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-lime-300 text-lime-700 hover:bg-lime-50 text-sm transition-colors">
            <Download className="w-4 h-4" /> Export JSON
          </button>
          <button onClick={handleImport} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-lime-300 text-lime-700 hover:bg-lime-50 text-sm transition-colors">
            <Upload className="w-4 h-4" /> Import JSON
          </button>
        </div>
      </div>

      <ChangePasswordCard user={user} />

      <div className="bg-white/70 backdrop-blur-xl border border-red-200/60 rounded-2xl p-5 shadow-lg shadow-red-500/5">
        <h3 className="text-sm font-bold text-red-700 mb-3">Danger Zone</h3>
        <div className="flex gap-2">
          <button onClick={onLogout} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-lime-300 text-lime-700 hover:bg-lime-50 text-sm transition-colors">
            Sign Out
          </button>
          <button onClick={handleClearData} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 text-sm transition-colors">
            <Trash2 className="w-4 h-4" /> Clear All Data
          </button>
        </div>
      </div>
    </div>
  );
};


const ChangePasswordCard: React.FC<{ user: AuthUser }> = ({ user }) => {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState<'success' | 'error'>('success');

  const handleChange = async () => {
    if (!/^\d{4}$/.test(newPin)) { setMsg('New PIN must be 4 digits'); setMsgType('error'); return; }
    if (newPin !== confirmPin) { setMsg('PINs do not match'); setMsgType('error'); return; }
    try {
      await api.updateMember(user.id, { pin: newPin });
      setCurrentPin(''); setNewPin(''); setConfirmPin('');
      setMsg('Password changed successfully'); setMsgType('success');
      setTimeout(() => setMsg(''), 3000);
    } catch { setMsg('Failed to change password'); setMsgType('error'); }
  };

  return (
    <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-lg shadow-lime-500/5">
      <h3 className="text-sm font-bold text-lime-900 mb-3 flex items-center gap-2">
        <Key className="w-4 h-4 text-green-600" />
        Change Password
      </h3>
      <div className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-lime-700">Current PIN</label>
          <input type="password" value={currentPin} onChange={e => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Enter current PIN" className="mt-1 w-full bg-white/80 border border-lime-200 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-lime-700">New PIN</label>
            <input type="password" value={newPin} onChange={e => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="4 digits" className="mt-1 w-full bg-white/80 border border-lime-200 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400" />
          </div>
          <div>
            <label className="text-xs font-semibold text-lime-700">Confirm New PIN</label>
            <input type="password" value={confirmPin} onChange={e => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Re-enter" className="mt-1 w-full bg-white/80 border border-lime-200 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400" />
          </div>
        </div>
        {msg && <p className={`text-xs ${msgType === 'success' ? 'text-green-600' : 'text-red-600'}`}>{msg}</p>}
        <button onClick={handleChange} disabled={!currentPin || !newPin || !confirmPin} className="w-full py-2 rounded-xl bg-lime-500 hover:bg-lime-600 text-white text-xs font-semibold transition-colors disabled:opacity-50">
          Change Password
        </button>
      </div>
    </div>
  );
};
