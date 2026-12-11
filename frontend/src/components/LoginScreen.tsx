import React, { useState } from 'react';
import { Mic, User, Key } from 'lucide-react';
import { api } from '../services/api';
import type { AuthUser } from '../types/task';

interface LoginScreenProps {
  onLogin: (user: AuthUser, token: string) => void,
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) { setError('Enter username and password'); return; }
    setLoading(true);
    setError('');
    try {
      // Find member by name, then login with PIN
      const members = await api.getMembersPublic();
      const member = members.find(m => m.name.toLowerCase() === username.trim().toLowerCase());
      if (!member) { setError('Username not found'); setLoading(false); return; }
      const res = await api.login(member.id, password);
      localStorage.setItem('vaanilink_token', res.token);
      localStorage.setItem('vaanilink_user', JSON.stringify(res.member));
      onLogin(res.member, res.token);
    } catch (err) {
      setError('Invalid username or password');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-lime-50 via-green-50 to-emerald-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src="/vaanilink_logo.png" alt="VaaniLink" className="w-40 h-28 rounded-2xl mx-auto mb-4 shadow-xl shadow-lime-500/20 object-contain bg-transparent" />
          <h1 className="text-2xl font-bold text-lime-900">VaaniLink</h1>
          <p className="text-sm text-lime-600 mt-1">Voice-to-Task Team Command Center</p>
        </div>

        <form onSubmit={handleLogin} className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-3xl p-6 shadow-2xl shadow-lime-500/10">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-lime-700">Username</label>
              <div className="flex items-center gap-2 bg-white/80 border border-lime-200 rounded-xl px-3 py-2.5 focus-within:ring-2 focus-within:ring-lime-400">
                <User className="w-4 h-4 text-lime-400" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="bg-transparent text-sm text-lime-900 placeholder-lime-400 focus:outline-none w-full"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-lime-700">Password</label>
              <div className="flex items-center gap-2 bg-white/80 border border-lime-200 rounded-xl px-3 py-2.5 focus-within:ring-2 focus-within:ring-lime-400">
                <Key className="w-4 h-4 text-lime-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your PIN"
                  className="bg-transparent text-sm text-lime-900 placeholder-lime-400 focus:outline-none w-full"
                />
              </div>
            </div>

            {error && <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl p-3">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-lime-500 to-green-500 text-white font-bold text-sm shadow-lg shadow-lime-500/30 hover:from-lime-600 hover:to-green-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                'Sign In'
              )}
            </button>
          </div>
        </form>

        <p className="text-center text-xs text-lime-500 mt-6 flex items-center justify-center gap-1">
          <Mic className="w-3 h-3" />
          Multilingual Voice-to-Task AI
        </p>
      </div>
    </div>
  );
};
