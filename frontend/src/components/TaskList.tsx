import React from 'react';
import { Check, Clock3, Pencil, Trash2 } from 'lucide-react';
import type { Task } from '../types/task';

interface TaskListProps {
  tasks: Task[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (task: Task) => void;
}

const formatDate = (value?: string | null): string => {
  if (!value) return 'No date';
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const formatTime = (value?: string | null): string => {
  if (!value) return '';
  const [hours, minutes] = value.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
};

const priorityColors: Record<string, string> = {
  high: 'text-rose-400 bg-rose-500/10 border-rose-500/30',
  medium: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
  low: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
};

const categoryColors: Record<string, string> = {
  study: 'text-blue-400 bg-blue-500/10',
  work: 'text-purple-400 bg-purple-500/10',
  health: 'text-emerald-400 bg-emerald-500/10',
  finance: 'text-amber-400 bg-amber-500/10',
  personal: 'text-rose-400 bg-rose-500/10',
  general: 'text-slate-400 bg-slate-500/10',
};

export const TaskList: React.FC<TaskListProps> = ({ tasks, onToggle, onDelete, onEdit }) => {
  if (tasks.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 rounded-2xl bg-slate-800/50 flex items-center justify-center mx-auto mb-4">
          <Check className="w-8 h-8 text-slate-600" />
        </div>
        <h3 className="text-sm font-semibold text-slate-400 mb-1">No tasks yet</h3>
        <p className="text-xs text-slate-500">Add a task by voice or manually</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {tasks.map((task) => (
        <article
          key={task.id}
          className={`group flex items-start gap-3 p-4 rounded-2xl border transition-all ${
            task.status === 'completed'
              ? 'bg-slate-900/30 border-slate-800/50 opacity-60'
              : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
          }`}
        >
          <button
            onClick={() => onToggle(task.id)}
            className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${
              task.status === 'completed'
                ? 'bg-indigo-600 border-indigo-600'
                : 'border-slate-600 hover:border-indigo-500'
            }`}
          >
            {task.status === 'completed' && <Check className="w-3 h-3 text-white" />}
          </button>

          <div className="flex-1 min-w-0">
            <h3 className={`text-sm font-semibold truncate ${task.status === 'completed' ? 'line-through text-slate-500' : 'text-white'}`}>
              {task.title}
            </h3>
            <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
              <span>{formatDate(task.scheduled_date)}</span>
              {task.scheduled_time && (
                <>
                  <span className="text-slate-700">·</span>
                  <Clock3 className="w-3 h-3" />
                  <span>{formatTime(task.scheduled_time)}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-2">
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-medium border ${priorityColors[task.priority] || priorityColors.medium}`}>
                {task.priority}
              </span>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-medium ${categoryColors[task.category] || categoryColors.general}`}>
                {task.category}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onEdit(task)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label={`Edit ${task.title}`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onDelete(task.id)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              aria-label={`Delete ${task.title}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </article>
      ))}
    </div>
  );
};
