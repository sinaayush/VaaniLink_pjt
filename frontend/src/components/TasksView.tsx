import React, { useState, useMemo } from 'react';
import { Search, Check, Clock3, Pencil, Trash2 } from 'lucide-react';
import type { Task, Member, AuthUser } from '../types/task';

interface TasksViewProps {
  tasks: Task[];
  members: Member[];
  currentUser: AuthUser;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onEditTask: (task: Task) => void;
  onAssignTask: (taskId: string, memberId: string | null) => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks, members, currentUser, onToggleTask, onDeleteTask, onEditTask, onAssignTask
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const isAdmin = currentUser.role === 'admin';

  const getMemberName = (memberId: string | null): string => {
    if (!memberId) return 'Open Pool';
    return members.find(m => m.id === memberId)?.name || 'Unknown';
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [tasks, search, statusFilter, priorityFilter]);

  const priorityColors: Record<string, string> = {
    high: 'bg-red-50 text-red-700',
    medium: 'bg-amber-50 text-amber-700',
    low: 'bg-lime-50 text-lime-700',
  };

  return (
    <div className="space-y-4">
      {/* Filters - Glass */}
      <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-4 shadow-lg shadow-lime-500/5">
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-2 bg-white/80 border border-lime-200 rounded-xl px-3 py-1.5 flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-lime-400" />
            <input
              type="text"
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-sm text-lime-900 placeholder-lime-400 focus:outline-none w-full"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-white/80 border border-lime-200 rounded-xl px-3 py-1.5 text-sm text-lime-900 focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-white/80 border border-lime-200 rounded-xl px-3 py-1.5 text-sm text-lime-900 focus:outline-none"
          >
            <option value="all">All Priority</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Task List - Glass */}
      <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl shadow-lg shadow-lime-500/5 overflow-hidden">
        <div className="divide-y divide-lime-100">
          {filteredTasks.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-lime-500">No tasks found</p>
            </div>
          ) : (
            filteredTasks.map(task => (
              // key uses task.id which is always a string
              <div key={task.id} className="p-4 hover:bg-white/50 transition-colors">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => onToggleTask(task.id)}
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                      task.status === 'completed'
                        ? 'bg-lime-500 border-lime-500 text-white'
                        : 'border-lime-300 hover:border-lime-400'
                    }`}
                  >
                    {task.status === 'completed' && <Check className="w-3 h-3" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${task.status === 'completed' ? 'line-through text-lime-400' : 'text-lime-900'}`}>
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${priorityColors[task.priority]}`}>
                        {task.priority}
                      </span>
                      <span className="text-[10px] text-lime-600 bg-lime-50 px-2 py-0.5 rounded-full">
                        {task.category}
                      </span>
                      <span className="text-[10px] text-lime-500">
                        {getMemberName(task.assigned_to || null)}
                      </span>
                      {task.scheduled_date && (
                        <span className="text-[10px] text-lime-500 flex items-center gap-1">
                          <Clock3 className="w-3 h-3" />
                          {task.scheduled_date}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {isAdmin && (
                      <select
                        value={task.assigned_to || ''}
                        onChange={(e) => onAssignTask(task.id, e.target.value || null)}
                        className="bg-white/80 border border-lime-200 rounded-lg px-2 py-1 text-[10px] text-lime-900 focus:outline-none"
                      >
                        <option value="">Open Pool</option>
                        {members.map(m => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    )}
                    <button
                      onClick={() => onEditTask(task)}
                      className="p-1.5 rounded-lg text-lime-400 hover:text-lime-700 hover:bg-lime-50 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteTask(task.id)}
                      className="p-1.5 rounded-lg text-lime-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
