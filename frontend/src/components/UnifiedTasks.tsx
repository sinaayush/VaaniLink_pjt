import React, { useState, useMemo } from 'react';
import { Search, Check, Clock, Pencil, Trash2, LayoutGrid, List, Plus } from 'lucide-react';
import { api } from '../services/api';
import type { Task, Member, AuthUser, TaskCreateInput, TaskUpdateInput } from '../types/task';

interface UnifiedTasksProps {
  tasks: Task[];
  members: Member[];
  currentUser: AuthUser;
  onTasksChanged: () => void;
}

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const UnifiedTasks: React.FC<UnifiedTasksProps> = ({ tasks, members, currentUser, onTasksChanged }) => {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [viewingTask, setViewingTask] = useState<Task | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const isAdmin = currentUser.role === 'admin';
  const getMember = (id: string | null | undefined) => members.find(m => m.id === id) || null;

  // Filters (apply to both views) — members only see their own tasks
  const baseTasks = isAdmin ? tasks : tasks.filter(t => t.assigned_to === currentUser.id);
  const filteredTasks = useMemo(() => baseTasks.filter(t => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [baseTasks, search, statusFilter, priorityFilter]);

  const priorityBadge = (p: string) => p === 'high'
    ? 'bg-red-100 text-red-800 border border-red-200'
    : 'bg-yellow-100 text-yellow-800 border border-yellow-200';

  // Board view columns: admin sees all, members see only themselves + Open Pool
  const columns = [
    { id: null, name: 'Open Pool', color: '#94a3b8' },
    ...(isAdmin ? members : members.filter(m => m.id === currentUser.id)).map(m => ({ id: m.id, name: m.name, color: m.color })),
  ];

  // New Task Modal state
  const [ntTitle, setNtTitle] = useState('');
  const [ntDesc, setNtDesc] = useState('');
  const [ntDate, setNtDate] = useState(new Date().toISOString().split('T')[0]);
  const [ntPriority, setNtPriority] = useState<'low' | 'high'>('low');
  const [ntAssign, setNtAssign] = useState<string | null>(null);

  // Edit Modal state
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editPriority, setEditPriority] = useState<'low' | 'high'>('low');
  const [editAssign, setEditAssign] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!ntTitle.trim()) return;
    const taskInput: TaskCreateInput = {
      title: ntTitle.trim(),
      description: ntDesc || null,
      scheduled_date: ntDate || null,
      scheduled_time: null,
      priority: ntPriority,
      category: 'general',
      reminder_required: true,
      original_transcript: '',
      language: 'en',
      assigned_to: isAdmin ? (ntAssign || ntAssign) : currentUser.id,
    };
    try {
      await api.createTask(taskInput);
      setShowAddModal(false);
      setNtTitle(''); setNtDesc(''); setNtDate(new Date().toISOString().split('T')[0]);
      setNtPriority('low'); setNtAssign(null);
      onTasksChanged();
    } catch { /* handled by parent */ }
  };

  const handleUpdate = async () => {
    if (!editingTask || !editTitle.trim()) return;
    const updates: TaskUpdateInput = {
      title: editTitle.trim(),
      scheduled_date: editDate || null,
      priority: editPriority,
      assigned_to: isAdmin ? editAssign : currentUser.id,
    };
    try {
      await api.updateTask(editingTask.id, updates);
      setEditingTask(null);
      onTasksChanged();
    } catch { /* handled */ }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this task?')) return;
    try { await api.deleteTask(id); onTasksChanged(); } catch { /* handled */ }
  };

  const handleToggle = async (task: Task) => {
    try {
      await api.toggleTask(task.id);
      onTasksChanged();
    } catch { /* handled */ }
  };

  const openEdit = (task: Task) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDate(task.scheduled_date || '');
    setEditPriority(task.priority);
    setEditAssign(task.assigned_to || null);
  };

  // Mini calendar state (embedded in list view)
  const [calDate, setCalDate] = useState(new Date());
  const [calSelected, setCalSelected] = useState<string | null>(null);
  const calYear = calDate.getFullYear();
  const calMonth = calDate.getMonth();
  const calFirstDay = new Date(calYear, calMonth, 1).getDay();
  const calDaysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const calToday = new Date();
  const calTodayStr = `${calToday.getFullYear()}-${String(calToday.getMonth() + 1).padStart(2, '0')}-${String(calToday.getDate()).padStart(2, '0')}`;
  const calSelectedTasks = calSelected ? filteredTasks.filter(t => t.scheduled_date === calSelected) : [];



  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-4 shadow-lg shadow-lime-500/5">
        <div className="flex flex-wrap gap-3 items-center">
          {/* View toggle */}
          <div className="flex bg-lime-100 rounded-xl p-1">
            <button onClick={() => setViewMode('board')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === 'board' ? 'bg-white shadow text-lime-800' : 'text-lime-600'}`}>
              <LayoutGrid className="w-3.5 h-3.5" /> Board
            </button>
            <button onClick={() => setViewMode('list')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === 'list' ? 'bg-white shadow text-lime-800' : 'text-lime-600'}`}>
              <List className="w-3.5 h-3.5" /> List
            </button>
          </div>

          {/* Search */}
          <div className="flex items-center gap-2 bg-white/80 border border-lime-200 rounded-xl px-3 py-2 flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-lime-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks..." className="bg-transparent text-sm text-lime-900 placeholder-lime-400 focus:outline-none w-full" />
          </div>

          {/* Filters */}
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="bg-white/80 border border-lime-200 rounded-xl px-3 py-2 text-sm text-lime-900">
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
          </select>
          <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} className="bg-white/80 border border-lime-200 rounded-xl px-3 py-2 text-sm text-lime-900">
            <option value="all">All Priority</option>
            <option value="high">High</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Board View */}
      {viewMode === 'board' && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {columns.map(col => {
            const colTasks = filteredTasks.filter(t => t.assigned_to === col.id);
            return (
              <div key={col.id || 'open'} className="flex-shrink-0 w-72">
                <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-3 mb-3 shadow-lg shadow-lime-500/5">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: col.color }} />
                    <h3 className="text-sm font-bold text-lime-900 truncate">{col.name}</h3>
                    <span className="ml-auto text-xs font-medium text-lime-600 bg-lime-100 px-2 py-0.5 rounded-full">
                      {colTasks.filter(t => t.status === 'pending').length}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  {colTasks.map(task => {
                    const assignee = getMember(task.assigned_to);
                    return (
                      <div
                        key={task.id}
                        onClick={() => { setViewingTask(task); }}
                        className="bg-white/80 backdrop-blur-xl border border-lime-200/60 rounded-xl p-3 cursor-pointer hover:shadow-lg transition-all border-l-4"
                        style={{ borderLeftColor: assignee?.color || '#94a3b8' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-sm font-medium flex-1 ${task.status === 'completed' ? 'line-through text-lime-400' : 'text-lime-900'}`}>
                            {task.title}
                          </p>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${priorityBadge(task.priority)}`}>
                            {task.priority}
                          </span>
                        </div>
                        {task.description && <p className="text-xs text-lime-500 mt-1 truncate">{task.description}</p>}
                        <div className="flex items-center gap-2 mt-2">
                          {isAdmin && assignee && (
                            <div className="flex items-center gap-1">
                              <div className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[8px] font-bold" style={{ backgroundColor: assignee.color }}>{assignee.name.charAt(0)}</div>
                              <span className="text-[10px] text-lime-600">{assignee.name}</span>
                            </div>
                          )}
                          {task.scheduled_date && <span className="text-[10px] text-lime-500 flex items-center gap-1"><Clock className="w-3 h-3" />{task.scheduled_date}</span>}
                        </div>
                      </div>
                    );
                  })}
                  {(isAdmin || col.id === currentUser.id) && (
                    <button onClick={() => { setNtAssign(col.id); setShowAddModal(true); }} className="w-full py-2 rounded-xl border-2 border-dashed border-lime-300 text-lime-600 text-xs font-medium hover:bg-lime-50 transition-colors flex items-center justify-center gap-1">
                      <Plus className="w-3.5 h-3.5" /> Add task
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Task list */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl shadow-lg shadow-lime-500/5 overflow-hidden">
              <div className="divide-y divide-lime-100">
                {filteredTasks.length === 0 ? (
                  <div className="p-8 text-center"><p className="text-sm text-lime-500">No tasks found</p></div>
                ) : filteredTasks.map(task => {
                  const assignee = getMember(task.assigned_to);
                  return (
                    <div key={task.id} className="p-4 hover:bg-white/50 transition-colors flex items-center gap-3">
                      <button onClick={() => handleToggle(task)} className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${task.status === 'completed' ? 'bg-lime-500 border-lime-500 text-white' : 'border-lime-300 hover:border-lime-400'}`}>
                        {task.status === 'completed' && <Check className="w-3.5 h-3.5" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium ${task.status === 'completed' ? 'line-through text-lime-400' : 'text-lime-900'}`}>{task.title}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${priorityBadge(task.priority)}`}>{task.priority}</span>
                          {isAdmin && assignee && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-medium text-white" style={{ backgroundColor: assignee.color }}>{assignee.name}</span>
                          )}
                          {task.scheduled_date && <span className="text-[10px] text-lime-500">{task.scheduled_date}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {isAdmin && (
                          <select value={task.assigned_to || ''} onChange={e => { api.updateTask(task.id, { assigned_to: e.target.value || null }).then(onTasksChanged); }} className="bg-white/80 border border-lime-200 rounded-lg px-2 py-1 text-[10px] text-lime-900">
                            <option value="">Open Pool</option>
                            {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                          </select>
                        )}
                        <button onClick={() => openEdit(task)} className="p-1.5 rounded-lg text-lime-400 hover:text-lime-700 hover:bg-lime-50"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => handleDelete(task.id)} className="p-1.5 rounded-lg text-lime-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mini Calendar */}
          <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-lg shadow-lime-500/5 h-fit">
            <div className="flex items-center justify-between mb-3">
              <button onClick={() => setCalDate(new Date(calYear, calMonth - 1, 1))} className="p-1.5 rounded-lg text-lime-700 hover:bg-lime-100">←</button>
              <h3 className="text-sm font-bold text-lime-900">{MONTHS[calMonth]} {calYear}</h3>
              <button onClick={() => setCalDate(new Date(calYear, calMonth + 1, 1))} className="p-1.5 rounded-lg text-lime-700 hover:bg-lime-100">→</button>
            </div>
            <div className="grid grid-cols-7 gap-0.5 mb-1">
              {DAYS.map((d, i) => <div key={i} className="text-center text-[10px] font-bold text-lime-500 py-0.5">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {Array.from({ length: calFirstDay }).map((_, i) => <div key={`e${i}`} className="h-8" />)}
              {Array.from({ length: calDaysInMonth }).map((_, i) => {
                const day = i + 1;
                const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayTasks = filteredTasks.filter(t => t.scheduled_date === dateStr);
                const isToday = dateStr === calTodayStr;
                const isSelected = dateStr === calSelected;
                return (
                  <button key={day} onClick={() => setCalSelected(isSelected ? null : dateStr)}
                    className={`h-8 rounded-lg flex flex-col items-center justify-center text-xs transition-all ${isSelected ? 'bg-lime-500 text-white font-bold' : isToday ? 'bg-lime-100 text-lime-800 font-bold border border-lime-300' : dayTasks.length > 0 ? 'bg-white/80 text-lime-900 hover:bg-lime-50 font-medium' : 'text-lime-500 hover:bg-lime-50'}`}>
                    <span>{day}</span>
                    {dayTasks.length > 0 && (
                      <div className="flex gap-0.5 mt-0.5">
                        {dayTasks.slice(0, 3).map((t, idx) => {
                          const assignee = getMember(t.assigned_to);
                          return <span key={idx} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: assignee?.color || '#94a3b8' }} title={`${t.title} — ${assignee?.name || 'Unassigned'}`} />;
                        })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            {calSelected && (
              <div className="mt-3 pt-3 border-t border-lime-100">
                <p className="text-xs font-bold text-lime-700 mb-2">{new Date(`${calSelected}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                {calSelectedTasks.length === 0 ? (
                  <p className="text-xs text-lime-400 text-center py-2">No tasks</p>
                ) : (
                  <div className="space-y-1.5">
                    {calSelectedTasks.slice(0, 5).map(task => {
                      const assignee = getMember(task.assigned_to);
                      return (
                        <div key={task.id} className="flex items-center gap-2 p-2 rounded-lg bg-white/60 border border-lime-100">
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: assignee?.color || '#94a3b8' }} />
                          <p className={`text-xs flex-1 truncate ${task.status === 'completed' ? 'line-through text-lime-400' : 'text-lime-900'}`}>{task.title}</p>
                          {assignee && <span className="text-[10px] text-lime-600 flex-shrink-0">{assignee.name}</span>}
                        </div>
                      );
                    })}
                    {calSelectedTasks.length > 5 && <p className="text-[10px] text-lime-500 text-center">+{calSelectedTasks.length - 5} more</p>}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* View Task Modal */}
      {viewingTask && (
        <div className="fixed inset-0 z-50 bg-lime-900/20 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setViewingTask(null)}>
          <div className="bg-white/90 backdrop-blur-xl border border-lime-200/60 rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-lime-900">{viewingTask.title}</h3>
                <p className="text-xs text-lime-600 mt-1">{viewingTask.priority} priority</p>
              </div>
              <button onClick={() => setViewingTask(null)} className="p-1 rounded-lg text-lime-400 hover:text-lime-700 hover:bg-lime-50">✕</button>
            </div>
            {viewingTask.description && <p className="text-sm text-lime-700 mb-4">{viewingTask.description}</p>}
            <div className="space-y-3 mb-4">
              <div className="flex items-center justify-between"><span className="text-xs text-lime-600">Status</span><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${viewingTask.status === 'completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{viewingTask.status}</span></div>
              <div className="flex items-center justify-between"><span className="text-xs text-lime-600">Assigned to</span><span className="text-xs font-medium text-lime-900">{getMember(viewingTask.assigned_to)?.name || 'Open Pool'}</span></div>
              {viewingTask.scheduled_date && <div className="flex items-center justify-between"><span className="text-xs text-lime-600">Due</span><span className="text-xs font-medium text-lime-900">{viewingTask.scheduled_date}</span></div>}
            </div>
            <div className="flex gap-2">
              <button onClick={() => { handleToggle(viewingTask); setViewingTask(null); }} className="flex-1 py-2 rounded-xl bg-lime-500 text-white text-xs font-medium">{viewingTask.status === 'completed' ? 'Mark Pending' : 'Mark Done'}</button>
              {isAdmin && <button onClick={() => { openEdit(viewingTask); setViewingTask(null); }} className="py-2 px-3 rounded-xl border border-lime-300 text-lime-700 text-xs font-medium"><Pencil className="w-3.5 h-3.5" /></button>}
              <button onClick={() => { handleDelete(viewingTask.id); setViewingTask(null); }} className="py-2 px-3 rounded-xl border border-red-200 text-red-600 text-xs font-medium"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        </div>
      )}

      {/* New Task Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-lime-200/60 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-lime-200/60 flex items-center justify-between bg-white/70">
              <h3 className="text-sm font-bold text-lime-900">Create New Task</h3>
              <button onClick={() => setShowAddModal(false)} className="p-1.5 rounded-lg text-lime-600 hover:text-lime-900 hover:bg-lime-100">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="text-xs font-semibold text-lime-700">Task Name *</label><input value={ntTitle} onChange={e => setNtTitle(e.target.value)} placeholder="e.g. Submit assignment" className="mt-1 w-full bg-lime-50 border border-lime-200/60 rounded-xl px-4 py-2.5 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400" /></div>
              <div><label className="text-xs font-semibold text-lime-700">Task Details</label><textarea value={ntDesc} onChange={e => setNtDesc(e.target.value)} placeholder="Optional..." rows={2} className="mt-1 w-full bg-lime-50 border border-lime-200/60 rounded-xl px-4 py-2.5 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400 resize-none" /></div>
              <div><label className="text-xs font-semibold text-lime-700">Due Date</label><input type="date" value={ntDate} onChange={e => setNtDate(e.target.value)} className="mt-1 w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs font-semibold text-lime-700">Priority</label><div className="flex gap-2 mt-1">
                  <button onClick={() => setNtPriority('low')} className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${ntPriority === 'low' ? 'bg-yellow-100 border-yellow-400 text-yellow-800' : 'border-lime-200 text-lime-600'}`}>Low</button>
                  <button onClick={() => setNtPriority('high')} className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${ntPriority === 'high' ? 'bg-red-100 border-red-400 text-red-800' : 'border-lime-200 text-lime-600'}`}>High</button>
                </div></div>
                {isAdmin && <div><label className="text-xs font-semibold text-lime-700">Assign To</label><select value={ntAssign || ''} onChange={e => setNtAssign(e.target.value || null)} className="mt-1 w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900"><option value="">Unassigned</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>}
                {!isAdmin && <p className="text-xs text-lime-600 bg-lime-50 rounded-xl px-3 py-2">This task will be assigned to you.</p>}
              </div>
            </div>
            <div className="p-4 border-t border-lime-200/60 bg-lime-50/80 flex gap-3">
              <button onClick={() => setShowAddModal(false)} className="flex-1 py-2.5 rounded-xl border border-lime-200/60 text-lime-700 text-xs font-semibold">Cancel</button>
              <button onClick={handleCreate} disabled={!ntTitle.trim()} className="flex-1 py-2.5 rounded-xl bg-lime-500 text-white text-xs font-semibold disabled:opacity-50">Create Task</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white/90 backdrop-blur-xl border border-lime-200/60 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-lime-200/60 flex items-center justify-between bg-white/70">
              <h3 className="text-sm font-bold text-lime-900">Edit Task</h3>
              <button onClick={() => setEditingTask(null)} className="p-1.5 rounded-lg text-lime-600 hover:text-lime-900 hover:bg-lime-100">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="text-xs font-semibold text-lime-700">Task Name *</label><input value={editTitle} onChange={e => setEditTitle(e.target.value)} className="mt-1 w-full bg-lime-50 border border-lime-200/60 rounded-xl px-4 py-2.5 text-sm text-lime-900" /></div>
              <div><label className="text-xs font-semibold text-lime-700">Due Date</label><input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} className="mt-1 w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900" /></div>
              <div><label className="text-xs font-semibold text-lime-700">Priority</label><div className="flex gap-2 mt-1">
                <button onClick={() => setEditPriority('low')} className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${editPriority === 'low' ? 'bg-yellow-100 border-yellow-400 text-yellow-800' : 'border-lime-200 text-lime-600'}`}>Low</button>
                <button onClick={() => setEditPriority('high')} className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${editPriority === 'high' ? 'bg-red-100 border-red-400 text-red-800' : 'border-lime-200 text-lime-600'}`}>High</button>
              </div></div>
              {isAdmin && <div><label className="text-xs font-semibold text-lime-700">Assign To</label><select value={editAssign || ''} onChange={e => setEditAssign(e.target.value || null)} className="mt-1 w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900"><option value="">Unassigned</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>}
            </div>
            <div className="p-4 border-t border-lime-200/60 bg-lime-50/80 flex gap-3">
              <button onClick={() => setEditingTask(null)} className="flex-1 py-2.5 rounded-xl border border-lime-200/60 text-lime-700 text-xs font-semibold">Cancel</button>
              <button onClick={handleUpdate} disabled={!editTitle.trim()} className="flex-1 py-2.5 rounded-xl bg-lime-500 text-white text-xs font-semibold disabled:opacity-50">Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
