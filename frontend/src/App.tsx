import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { Mic, X, Check, MessageSquareQuote, Sparkles } from 'lucide-react';
import { api } from './services/api';
import { LoginScreen } from './components/LoginScreen';
import { DashboardLayout } from './components/DashboardLayout';
import { DashboardHome } from './components/DashboardHome';
import { UnifiedTasks } from './components/UnifiedTasks';
import { SettingsView } from './components/SettingsView';
import { TeamManagement } from './components/TeamManagement';
import { VoiceRecorder } from './components/VoiceRecorder';
// Lazy-load Sabha-Sadan (Excalidraw is heavy) — only fetched when the tab is opened
const SabhaSadan = lazy(() => import('./components/SabhaSadan').then(m => ({ default: m.SabhaSadan })));
import type { Task, Member, AuthUser, ExtractedTask, TaskCreateInput, TaskUpdateInput, PriorityType, CategoryType } from './types/task';

export const App = () => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [currentView, setCurrentView] = useState('dashboard');
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [extractedTask, setExtractedTask] = useState<ExtractedTask | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [newTaskMemberId, setNewTaskMemberId] = useState<string | null>(null);

  // Check for existing session
  useEffect(() => {
    const savedToken = localStorage.getItem('vaanilink_token');
    const savedUser = localStorage.getItem('vaanilink_user');
    if (savedToken && savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem('vaanilink_token');
        localStorage.removeItem('vaanilink_user');
      }
    }
    setLoading(false);
  }, []);

  // Load tasks and members when logged in
  const loadTasks = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getTasks();
      setTasks(data);
    } catch (err) {
      console.error('Error loading tasks:', err);
    }
  }, [user]);

  const loadMembers = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getMembers();
      setMembers(data);
    } catch (err) {
      console.error('Error loading members:', err);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadTasks();
      loadMembers();
    }
  }, [user, loadTasks, loadMembers]);

  const handleLogin = (u: AuthUser, _t: string) => {
    setUser(u);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout errors
    }
    setUser(null);
    setTasks([]);
    setMembers([]);
    localStorage.removeItem('vaanilink_token');
    localStorage.removeItem('vaanilink_user');
  };

  // Task operations handled in UnifiedTasks component

  const handleConfirmTask = async (taskInput: TaskCreateInput) => {
    try {
      const created = await api.createTask(taskInput);
      setTasks((prev) => [created, ...prev]);
      setExtractedTask(null);
    } catch (err) {
      console.error('Failed to create task:', err);
      setError('Failed to create task. Please try again.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleUpdateTask = async (taskId: string, updates: TaskUpdateInput) => {
    try {
      const updated = await api.updateTask(taskId, updates);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      setEditingTask(null);
    } catch (err) {
      console.error('Failed to update task:', err);
      setError('Failed to update task. Please try again.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleTaskExtracted = (extracted: ExtractedTask) => {
    setIsVoiceOpen(false);
    setExtractedTask(extracted);
  };

  // Loading screen
  if (loading) {
    return (
      <div className="min-h-screen bg-lime-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-lime-400/50 border-t-indigo-500 rounded-full animate-spin" />
      </div>
    );
  }

  // Login screen
  if (!user) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  // Main dashboard
  return (
    <DashboardLayout
      user={user}
      onLogout={handleLogout}
      onNavigate={setCurrentView}
      currentView={currentView}
    >
      {/* Error Toast */}
      {error && (
        <div className="fixed top-4 right-4 z-50 bg-rose-500 text-lime-900 px-4 py-2 rounded-xl shadow-lg text-sm font-medium animate-slide-up">
          {error}
        </div>
      )}
      {currentView === 'dashboard' && (
        <DashboardHome tasks={tasks} members={members} currentUser={user} />
      )}
      {currentView === 'board' && (
        <UnifiedTasks
          tasks={tasks}
          members={members}
          currentUser={user}
          onTasksChanged={loadTasks}
        />
      )}
      {currentView === 'sabha' && (
        <Suspense fallback={
          <div className="flex items-center justify-center py-24">
            <div className="text-center">
              <div className="w-8 h-8 border-2 border-lime-400/50 border-t-lime-500 rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-lime-600">Loading Sabha-Sadan...</p>
            </div>
          </div>
        }>
          <SabhaSadan
            user={user}
            members={members}
          />
        </Suspense>
      )}
      {currentView === 'team' && user.role === 'admin' && <TeamManagement members={members} currentUser={user} onChanged={loadMembers} />}
      {currentView === 'settings' && <SettingsView user={user} tasks={tasks} onLogout={handleLogout} />}
      {/* Floating Mic Button */}
      <button
        onClick={() => setIsVoiceOpen(true)}
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-lime-400 to-green-500 flex items-center justify-center shadow-lg shadow-lime-500/30 hover:scale-105 transition-transform"
        aria-label="Add by voice"
      >
        <Mic className="w-6 h-6 text-lime-900" />
      </button>
      {/* Voice Modal */}
      {isVoiceOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-4 animate-fade-in">
          <div className="w-full max-w-md animate-slide-up" onMouseDown={(e) => e.stopPropagation()}>
            <button
              onClick={() => setIsVoiceOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-xl text-lime-600 hover:text-lime-900 hover:bg-lime-100 transition-colors z-10"
              aria-label="Close voice recorder"
            >
              <Check className="w-5 h-5" />
            </button>
            <VoiceRecorder
              onTaskExtracted={handleTaskExtracted}
            />
          </div>
        </div>
      )}
      {/* Task Confirm Modal (from voice) */}
      {extractedTask && (
        <TaskConfirmModal
          extractedTask={extractedTask}
          members={members}
          currentUser={user}
          onConfirm={handleConfirmTask}
          onCancel={() => setExtractedTask(null)}
        />
      )}
      {/* New Task Modal */}
      {showAddTaskModal && (
        <NewTaskModal
          members={members}
          currentUser={user}
          presetMemberId={newTaskMemberId}
          onConfirm={(taskInput) => {
            handleConfirmTask(taskInput);
            setShowAddTaskModal(false);
            setNewTaskMemberId(null);
          }}
          onCancel={() => { setShowAddTaskModal(false); setNewTaskMemberId(null); }}
        />
      )}
      {/* Edit Task Modal */}
      {editingTask && (
        <EditTaskModal
          task={editingTask}
          members={members}
          currentUser={user}
          onSave={handleUpdateTask}
          onCancel={() => setEditingTask(null)}
        />
      )}
    </DashboardLayout>
  );
};

// NewTaskModal — simplified form for creating tasks
const NewTaskModal: React.FC<{
  members: Member[];
  currentUser: AuthUser;
  presetMemberId: string | null;
  onConfirm: (task: TaskCreateInput) => void;
  onCancel: () => void;
}> = ({ members, currentUser, presetMemberId, onConfirm, onCancel }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split('T')[0]);
  const [priority, setPriority] = useState<PriorityType>('low');
  const [assignedTo, setAssignedTo] = useState<string | null>(presetMemberId || null);
  const isAdmin = currentUser.role === 'admin';

  const handleSave = () => {
    if (!title.trim()) return;
    onConfirm({
      title: title.trim(),
      description: description || null,
      scheduled_date: scheduledDate || null,
      scheduled_time: null,
      priority,
      category: 'general',
      reminder_required: true,
      original_transcript: '',
      language: 'en',
      assigned_to: isAdmin ? assignedTo : currentUser.id,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="bg-white/90 backdrop-blur-xl border border-lime-200/60 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up flex flex-col">
        <div className="px-6 py-4 border-b border-lime-200/60 flex items-center justify-between bg-white/70">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-lime-100 border border-lime-400/50 flex items-center justify-center text-lime-700">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-lime-900">Create New Task</h3>
              <p className="text-xs text-lime-600">Fill in the details below</p>
            </div>
          </div>
          <button onClick={onCancel} className="p-1.5 rounded-lg text-lime-600 hover:text-lime-900 hover:bg-lime-100 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Task Name *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Submit DBMS assignment"
              className="w-full bg-lime-50 border border-lime-200/60 rounded-2xl px-4 py-3 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400 transition-all"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Task Details</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional details..."
              rows={2}
              className="w-full bg-lime-50 border border-lime-200/60 rounded-2xl px-4 py-3 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400 transition-all resize-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Due Date</label>
            <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Priority</label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'high'] as PriorityType[]).map((p) => (
                <button key={p} type="button" onClick={() => setPriority(p)} className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-all ${priority === p ? p === 'high' ? 'bg-red-50 border-red-400 text-red-600 shadow-md shadow-rose-500/20' : 'bg-yellow-50 border-yellow-400 text-yellow-700 shadow-md shadow-yellow-500/20' : 'border-lime-200/60 bg-lime-50 text-lime-600 hover:border-slate-700'}`}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          {isAdmin && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-lime-700">Assign To</label>
              <select
                value={assignedTo || ''}
                onChange={(e) => setAssignedTo(e.target.value || null)}
                className="w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none"
              >
                <option value="">Unassigned</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className="p-4 border-t border-lime-200/60 bg-lime-50/80 flex items-center gap-3">
          <button onClick={onCancel} className="flex-1 py-3 rounded-2xl border border-lime-200/60 text-lime-700 hover:bg-lime-100/80 font-semibold text-xs transition-colors">
            Cancel
          </button>
          <button onClick={handleSave} disabled={!title.trim()} className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-lime-500 to-green-500 text-white font-semibold text-xs shadow-lg shadow-lime-500/30 flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">
            <Check className="w-4 h-4" />
            Create Task
          </button>
        </div>
      </div>
    </div>
  );
};

// TaskConfirmModal — matches NewTaskModal layout from Tasks tab
const TaskConfirmModal: React.FC<{
  extractedTask: ExtractedTask;
  members: Member[];
  currentUser: AuthUser;
  onConfirm: (task: TaskCreateInput) => void;
  onCancel: () => void;
}> = ({ extractedTask, members, currentUser, onConfirm, onCancel }) => {
  const [title, setTitle] = useState(extractedTask.title);
  const [description, setDescription] = useState(extractedTask.description || '');
  const [scheduledDate, setScheduledDate] = useState(extractedTask.scheduled_date || '');
  const [priority, setPriority] = useState<PriorityType>(extractedTask.priority);
  const [assignedTo, setAssignedTo] = useState<string | null>(() => {
    if (!extractedTask.assigned_to) return null;
    if (extractedTask.assigned_to === 'self') return currentUser.id;
    // Fuzzy match member name
    const lowerName = extractedTask.assigned_to.toLowerCase().trim();
    const match = members.find(m =>
      m.name.toLowerCase() === lowerName ||
      m.name.toLowerCase().includes(lowerName) ||
      lowerName.includes(m.name.toLowerCase())
    );
    return match ? match.id : null;
  });

  const isAdmin = currentUser.role === 'admin';
  // Members can only assign to themselves
  const effectiveAssignee = isAdmin ? assignedTo : currentUser.id;

  const handleSave = () => {
    if (!title.trim()) return;
    onConfirm({
      title: title.trim(),
      description: description || null,
      scheduled_date: scheduledDate || null,
      scheduled_time: extractedTask.scheduled_time || null,
      priority,
      category: extractedTask.category,
      reminder_required: extractedTask.reminder_required,
      original_transcript: extractedTask.original_transcript,
      language: extractedTask.language,
      assigned_to: effectiveAssignee,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="bg-white/90 backdrop-blur-xl border border-lime-200/60 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-lime-200/60 flex items-center justify-between bg-white/70">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-lime-100 border border-lime-400/50 flex items-center justify-center text-lime-700">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-lime-900">AI Understood This Task</h3>
              <p className="text-xs text-lime-600">Review or adjust before saving</p>
            </div>
          </div>
          <button onClick={onCancel} className="p-1.5 rounded-lg text-lime-600 hover:text-lime-900 hover:bg-lime-100 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-5 overflow-y-auto">
          {extractedTask.original_transcript && (
            <div className="p-3.5 rounded-2xl bg-lime-100 border border-lime-300/50 flex items-start gap-2.5">
              <MessageSquareQuote className="w-4 h-4 text-lime-700 flex-shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="text-lime-600 font-semibold">You said: </span>
                <span className="text-lime-800 italic">&quot;{extractedTask.original_transcript}&quot;</span>
                {extractedTask.language && (
                  <span className="ml-2 px-1.5 py-0.5 rounded bg-lime-100 text-[10px] text-lime-600 uppercase font-mono">
                    {extractedTask.language}
                  </span>
                )}
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Task Name *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Submit DBMS assignment"
              className="w-full bg-lime-50 border border-lime-200/60 rounded-2xl px-4 py-3 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400 transition-all"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Task Details</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional details..."
              rows={2}
              className="w-full bg-lime-50 border border-lime-200/60 rounded-2xl px-4 py-3 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400 transition-all resize-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Due Date</label>
            <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Priority</label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'high'] as PriorityType[]).map((p) => (
                <button key={p} type="button" onClick={() => setPriority(p)} className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-all ${priority === p ? p === 'high' ? 'bg-red-50 border-red-400 text-red-600 shadow-md shadow-rose-500/20' : 'bg-yellow-50 border-yellow-400 text-yellow-700 shadow-md shadow-yellow-500/20' : 'border-lime-200/60 bg-lime-50 text-lime-600 hover:border-slate-700'}`}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          {/* Assign To — admin sees all members, members see only themselves */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Assign To</label>
            {isAdmin ? (
              <select
                value={assignedTo || ''}
                onChange={(e) => setAssignedTo(e.target.value || null)}
                className="w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none"
              >
                <option value="">Unassigned</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-lime-50 border border-lime-200/60">
                <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white" style={{ backgroundColor: currentUser.color }}>
                  {currentUser.name.charAt(0)}
                </div>
                <span className="text-sm text-lime-900">{currentUser.name} (You)</span>
              </div>
            )}
          </div>
        </div>
        <div className="p-4 border-t border-lime-200/60 bg-lime-50/80 flex items-center gap-3">
          <button onClick={onCancel} className="flex-1 py-3 rounded-2xl border border-lime-200/60 text-lime-700 hover:bg-lime-100/80 font-semibold text-xs transition-colors">
            Discard
          </button>
          <button onClick={handleSave} disabled={!title.trim()} className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-lime-500 to-green-500 text-white font-semibold text-xs shadow-lg shadow-lime-500/30 flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">
            <Check className="w-4 h-4" />
            <span>Create Task</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// EditTaskModal
const EditTaskModal: React.FC<{
  task: Task;
  members: Member[];
  currentUser: AuthUser;
  onSave: (taskId: string, updates: TaskUpdateInput) => void;
  onCancel: () => void;
}> = ({ task, members, onSave, onCancel }) => {
  const [title, setTitle] = useState(task.title);
  const [scheduledDate, setScheduledDate] = useState(task.scheduled_date || '');
  const [scheduledTime, setScheduledTime] = useState(task.scheduled_time || '');
  const [priority, setPriority] = useState<PriorityType>(task.priority);
  const [category, setCategory] = useState<CategoryType>(task.category);
  const [assignedTo, setAssignedTo] = useState<string | null>(task.assigned_to || null);

  const categories: { label: string; value: CategoryType; color: string }[] = [
    { label: 'Study', value: 'study', color: 'border-blue-400/50 text-blue-700 bg-blue-50' },
    { label: 'Work', value: 'work', color: 'border-purple-400/50 text-purple-700 bg-purple-50' },
    { label: 'Health', value: 'health', color: 'border-emerald-400/40 text-emerald-700 bg-emerald-500/10' },
    { label: 'Finance', value: 'finance', color: 'border-amber-400/40 text-amber-700 bg-amber-500/10' },
    { label: 'Personal', value: 'personal', color: 'border-red-400/40 text-red-600 bg-rose-50' },
    { label: 'General', value: 'general', color: 'border-slate-500/40 text-lime-600 bg-slate-500/10' },
  ];

  const handleSave = () => {
    if (!title.trim()) return;
    onSave(task.id, {
      title: title.trim(),
      scheduled_date: scheduledDate || null,
      scheduled_time: scheduledTime || null,
      priority,
      category,
      assigned_to: assignedTo,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="bg-white/90 backdrop-blur-xl border border-lime-200/60 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-lime-200/60 flex items-center justify-between bg-white/70">
          <h3 className="text-sm font-bold text-lime-900">Edit Task</h3>
          <button onClick={onCancel} className="p-1.5 rounded-lg text-lime-600 hover:text-lime-900 hover:bg-lime-100 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Task Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-lime-50 border border-lime-200/60 rounded-2xl px-4 py-3 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400 transition-all"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Date</label>
            <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Time</label>
            <input type="time" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} className="w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Priority</label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'high'] as PriorityType[]).map((p) => (
                <button key={p} type="button" onClick={() => setPriority(p)} className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-all ${priority === p ? p === 'high' ? 'bg-red-50 border-red-400 text-red-600 shadow-md shadow-rose-500/20' : 'bg-yellow-50 border-yellow-400 text-yellow-700 shadow-md shadow-yellow-500/20' : 'border-lime-200/60 bg-lime-50 text-lime-600 hover:border-slate-700'}`}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Category</label>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button key={c.value} type="button" onClick={() => setCategory(c.value)} className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${category === c.value ? `${c.color} ring-2 ring-lime-400/30` : 'border-lime-200/60 bg-lime-50 text-lime-600'}`}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-lime-700">Assign To</label>
            <select
              value={assignedTo || ''}
              onChange={(e) => setAssignedTo(e.target.value || null)}
              className="w-full bg-lime-50 border border-lime-200/60 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none"
            >
              <option value="">Unassigned</option>
              {members.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="p-4 border-t border-lime-200/60 bg-lime-50/80 flex items-center gap-3">
          <button onClick={onCancel} className="flex-1 py-3 rounded-2xl border border-lime-200/60 text-lime-700 hover:bg-lime-100/80 font-semibold text-xs transition-colors">
            Cancel
          </button>
          <button onClick={handleSave} className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-lime-500 to-green-500 text-lime-900 font-semibold text-xs flex items-center justify-center gap-1.5">
            <Check className="w-4 h-4" />
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;
