import React, { useState } from 'react';
import { Plus, Trash2, Edit2, X, Check, Shield, User } from 'lucide-react';
import type { Member, AuthUser } from '../types/task';
import { api } from '../services/api';

interface TeamViewProps {
  members: Member[];
  currentUser: AuthUser;
  onMembersChange: (members: Member[]) => void;
}

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6'];

export const TeamView: React.FC<TeamViewProps> = ({ members, currentUser, onMembersChange }) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '', color: '#6366f1', role: 'member', pin: '' });
  const [editFormData, setEditFormData] = useState({ name: '', color: '', role: 'member' as string });
  const [error, setError] = useState<string | null>(null);

  const isAdmin = currentUser.role === 'admin';

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.pin.trim()) {
      setError('Name and PIN are required');
      return;
    }
    if (formData.pin.length !== 4) {
      setError('PIN must be 4 digits');
      return;
    }
    try {
      const newMember = await api.createMember({
        name: formData.name.trim(),
        color: formData.color,
        role: formData.role as 'admin' | 'member',
        pin: formData.pin,
      });
      onMembersChange([...members, newMember]);
      setFormData({ name: '', color: '#6366f1', role: 'member', pin: '' });
      setShowAddForm(false);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    }
  };

  const handleEdit = async (memberId: string) => {
    try {
      const updated = await api.updateMember(memberId, {
        name: editFormData.name,
        color: editFormData.color,
        role: editFormData.role as 'admin' | 'member',
      });
      onMembersChange(members.map(m => m.id === memberId ? updated : m));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update member');
    }
  };

  const handleDelete = async (memberId: string) => {
    if (!confirm('Are you sure? This will unassign all their tasks.')) return;
    try {
      await api.deleteMember(memberId);
      onMembersChange(members.filter(m => m.id !== memberId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete member');
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* Add Member Button */}
      {isAdmin && (
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Member
        </button>
      )}

      {/* Add Member Form */}
      {showAddForm && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Add New Member</h3>
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">PIN (4 digits)</label>
                <input
                  type="password"
                  maxLength={4}
                  value={formData.pin}
                  onChange={(e) => setFormData({ ...formData, pin: e.target.value.replace(/\D/g, '') })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Color</label>
                <div className="flex gap-1 flex-wrap">
                  {COLORS.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFormData({ ...formData, color: c })}
                      className={`w-6 h-6 rounded-full border-2 ${formData.color === c ? 'border-white' : 'border-transparent'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400">Role</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none"
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium">
                Add Member
              </button>
              <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 rounded-xl border border-slate-800 text-slate-300 text-sm">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Members List */}
      <div className="space-y-2">
        {members.map((m) => (
          <div key={m.id} className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
            {editingId === m.id ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={editFormData.name}
                    onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none"
                  />
                  <select
                    value={editFormData.role}
                    onChange={(e) => setEditFormData({ ...editFormData, role: e.target.value })}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="flex gap-1">
                  {COLORS.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditFormData({ ...editFormData, color: c })}
                      className={`w-6 h-6 rounded-full border-2 ${editFormData.color === c ? 'border-white' : 'border-transparent'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleEdit(m.id)} className="p-1.5 rounded-lg bg-indigo-600 text-white">
                    <Check className="w-4 h-4" />
                  </button>
                  <button onClick={() => setEditingId(null)} className="p-1.5 rounded-lg border border-slate-800 text-slate-300">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold"
                  style={{ backgroundColor: m.color }}
                >
                  {m.name.charAt(0)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-white">{m.name}</p>
                    <span className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${
                      m.role === 'admin' ? 'bg-amber-500/10 text-amber-400' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {m.role === 'admin' ? <Shield className="w-3 h-3" /> : <User className="w-3 h-3" />}
                      {m.role}
                    </span>
                  </div>
                </div>
                {isAdmin && m.id !== currentUser.id && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingId(m.id);
                        setEditFormData({ name: m.name, color: m.color, role: m.role });
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-slate-800 transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(m.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
