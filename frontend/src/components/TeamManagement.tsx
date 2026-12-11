import React, { useState } from 'react';
import { UserPlus, Shield, X } from 'lucide-react';
import { api } from '../services/api';
import type { Member, AuthUser } from '../types/task';

const COLORS = ['#f59e0b', '#10b981', '#f43f5e', '#6366f1', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

interface TeamManagementProps {
  members: Member[];
  currentUser: AuthUser;
  onChanged: () => void;
}

export const TeamManagement: React.FC<TeamManagementProps> = ({ members, currentUser, onChanged }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<'member' | 'admin'>('member');
  const [pin, setPin] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const getUniqueColor = (memberName: string, existingMembers: Member[]) => {
    const hash = memberName.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    let idx = hash % COLORS.length;
    for (let i = 0; i < COLORS.length; i++) {
      const candidate = COLORS[(idx + i) % COLORS.length];
      if (!existingMembers.some(m => m.color === candidate)) return candidate;
    }
    return COLORS[idx];
  };
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPin, setEditPin] = useState('');
  const [error, setError] = useState('');

  const addMember = async () => {
    if (!name.trim() || !/^\d{4}$/.test(pin)) { setError('Enter a name and 4-digit PIN'); return; }
    if (members.some(m => m.name.toLowerCase() === name.trim().toLowerCase())) { setError('A member with this name already exists'); return; }
    try {
      await api.createMember({ name: name.trim(), color, role, pin });
      setName(''); setPin(''); setColor(COLORS[0]); setRole('member'); setShowAdd(false); setError(''); onChanged();
    } catch (err: any) { setError(err.message || 'Failed to add member'); }
  };

  const removeMember = async (member: Member) => {
    if (member.id === currentUser.id) { setError('You cannot delete yourself'); return; }
    if (!confirm(`Delete ${member.name}? Their tasks become unassigned.`)) return;
    setError('');
    try {
      await api.deleteMember(member.id);
      // Force parent to refresh after a short delay for DynamoDB consistency
      setTimeout(() => { onChanged(); }, 300);
    } catch (err: any) { setError(err.message || 'Failed to delete member'); }
  };

  const updateMember = async (member: Member) => {
    if (editPin && !/^\d{4}$/.test(editPin)) { setError('PIN must be 4 digits'); return; }
    try {
      await api.updateMember(member.id, editPin ? { pin: editPin } : {});
      setEditingId(null); setEditPin(''); setError(''); onChanged();
    } catch { setError('Failed to update PIN'); }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-lime-900">Team Members</h2>
          <p className="text-sm text-lime-600">Manage profiles, roles, and login PINs.</p>
        </div>
        <button onClick={() => { setShowAdd(!showAdd); setError(''); }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-lime-500 hover:bg-lime-600 text-white text-xs font-semibold transition-colors">
          <UserPlus className="w-3.5 h-3.5" /> Add Member
        </button>
      </div>

      {error && <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl p-3">{error}</p>}

      {showAdd && (
        <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-lg shadow-lime-500/5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="text-xs font-semibold text-lime-700">Name</label><input value={name} onChange={e => { setName(e.target.value); if (e.target.value.trim()) setColor(getUniqueColor(e.target.value.trim(), members)); }} placeholder="Member name" className="mt-1 w-full bg-white/80 border border-lime-200 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400" /></div>
            <div><label className="text-xs font-semibold text-lime-700">4-Digit PIN</label><input value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="1234" className="mt-1 w-full bg-white/80 border border-lime-200 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400" /></div>
          </div>
          <div><label className="text-xs font-semibold text-lime-700">Role</label><select value={role} onChange={e => setRole(e.target.value as 'member' | 'admin')} className="mt-1 w-full bg-white/80 border border-lime-200 rounded-xl px-3 py-2 text-sm text-lime-900"><option value="member">Member</option><option value="admin">Admin</option></select></div>
          <div><label className="text-xs font-semibold text-lime-700">Color</label><div className="flex gap-2 mt-1">{COLORS.map(c => <button key={c} onClick={() => setColor(c)} className={`w-7 h-7 rounded-lg transition-all ${color === c ? 'ring-2 ring-offset-2 ring-lime-400 scale-110' : ''}`} style={{ backgroundColor: c }} />)}</div></div>
          <div className="flex gap-2"><button onClick={addMember} className="flex-1 py-2 rounded-xl bg-lime-500 hover:bg-lime-600 text-white text-xs font-semibold">Add Member</button><button onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl border border-lime-300 text-lime-700 text-xs font-semibold">Cancel</button></div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {members.map(member => (
          <div key={member.id} className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-4 shadow-lg shadow-lime-500/5">
            {editingId === member.id ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3"><div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: member.color }}>{member.name.charAt(0)}</div><p className="text-sm font-semibold text-lime-900">{member.name}</p></div>
                <div><label className="text-[10px] font-semibold text-lime-600">New PIN</label><input value={editPin} onChange={e => setEditPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Leave blank to keep" className="mt-1 w-full bg-white/80 border border-lime-200 rounded-lg px-3 py-2 text-xs text-lime-900" /></div>
                <div className="flex gap-2"><button onClick={() => updateMember(member)} className="flex-1 py-2 rounded-xl bg-lime-500 text-white text-xs font-semibold">Save PIN</button><button onClick={() => { setEditingId(null); setEditPin(''); }} className="px-4 py-2 rounded-xl border border-lime-300 text-lime-700 text-xs">Cancel</button></div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-sm font-bold shadow-md" style={{ backgroundColor: member.color }}>{member.name.charAt(0)}</div>
                <div className="flex-1"><p className="text-sm font-semibold text-lime-900">{member.name}</p><p className="text-xs text-lime-600 capitalize flex items-center gap-1">{member.role === 'admin' && <Shield className="w-3 h-3" />}{member.role}{member.id === currentUser.id && <span className="text-lime-400">(you)</span>}</p></div>
                <button onClick={() => { setEditingId(member.id); setEditPin(''); setError(''); }} className="px-3 py-1.5 rounded-xl border border-lime-300 text-lime-700 text-xs font-medium">Edit PIN</button>
                {member.id !== currentUser.id && <button onClick={() => removeMember(member)} className="p-2 rounded-xl text-lime-400 hover:text-red-600 hover:bg-red-50"><X className="w-4 h-4" /></button>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
