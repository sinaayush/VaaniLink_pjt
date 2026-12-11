import React, { useState } from 'react';
import { Plus, Clock3, Pencil, Trash2, ChevronDown } from 'lucide-react';
import type { Task, Member, AuthUser } from '../types/task';

interface KanbanBoardProps {
  tasks: Task[];
  members: Member[];
  currentUser: AuthUser;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onAssignTask: (taskId: string, memberId: string | null) => void;
  onAddTask: (memberId: string | null) => void;
  onEditTask: (task: Task) => void;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  tasks, members, currentUser, onToggleTask, onDeleteTask, onAssignTask, onAddTask, onEditTask
}) => {
  const [viewingTask, setViewingTask] = useState<Task | null>(null);
  const isAdmin = currentUser.role === 'admin';

  const getMemberName = (memberId: string | null): string => {
    if (!memberId) return 'Open Pool';
    return members.find(m => m.id === memberId)?.name || 'Unknown';
  };

  const columns: { id: string | null; name: string; color: string }[] = [
    { id: null, name: 'Open Pool', color: '#64748b' },
    ...members.map(m => ({ id: m.id, name: m.name, color: m.color })),
  ];

  // priorityColors removed — using member color for borders instead
  const priorityBadge: Record<string, string> = {
    high: 'bg-red-50 text-red-700',
    medium: 'bg-amber-50 text-amber-700',
    low: 'bg-lime-50 text-lime-700',
  };

  return (
    <div>
      {/* Kanban Columns */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map(col => {
          const colTasks = tasks.filter(t => t.assigned_to === col.id);
          return (
            <div key={col.id || 'open'} className="flex-shrink-0 w-72">
              {/* Column Header - Glass */}
              <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-3 mb-3 shadow-lg shadow-lime-500/5">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: col.color }} />
                  <h3 className="text-sm font-bold text-lime-900 truncate">{col.name}</h3>
                  <span className="ml-auto text-xs font-medium text-lime-600 bg-lime-100 px-2 py-0.5 rounded-full">
                    {colTasks.filter(t => t.status === 'pending').length}
                  </span>
                </div>
              </div>

              {/* Cards */}
              <div className="space-y-2">
                {colTasks.map(task => (
                  <div
                    key={task.id}
                    onClick={() => setViewingTask(task)}
                    className="bg-white/80 backdrop-blur-xl border border-lime-200/60 rounded-xl p-3 cursor-pointer hover:shadow-lg hover:shadow-lime-500/10 transition-all border-l-4"
                    style={{ borderLeftColor: members.find(m => m.id === task.assigned_to)?.color || '#94a3b8' }}
                  >
                    <p className={`text-sm font-medium mb-2 ${task.status === 'completed' ? 'line-through text-lime-400' : 'text-lime-900'}`}>
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${priorityBadge[task.priority]}`}>
                        {task.priority}
                      </span>
                      <span className="text-[10px] text-lime-600 bg-lime-50 px-2 py-0.5 rounded-full">
                        {task.category}
                      </span>
                      {task.scheduled_date && (
                        <span className="text-[10px] text-lime-500 flex items-center gap-1">
                          <Clock3 className="w-3 h-3" />
                          {task.scheduled_date}
                        </span>
                      )}
                    </div>
                  </div>
                ))}

                {/* Add Task Button */}
                <button
                  onClick={() => onAddTask(col.id)}
                  className="w-full py-2 rounded-xl border-2 border-dashed border-lime-300 text-lime-600 text-xs font-medium hover:bg-lime-50 hover:border-lime-400 transition-colors flex items-center justify-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Add task
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Task Detail Modal - Glass */}
      {viewingTask && (
        <div className="fixed inset-0 z-50 bg-lime-900/20 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setViewingTask(null)}>
          <div className="bg-white/90 backdrop-blur-xl border border-lime-200/60 rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-lime-900">{viewingTask.title}</h3>
                <p className="text-xs text-lime-600 mt-1">{viewingTask.category} • {viewingTask.priority}</p>
              </div>
              <button onClick={() => setViewingTask(null)} className="p-1 rounded-lg text-lime-400 hover:text-lime-700 hover:bg-lime-50">
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>

            {viewingTask.description && (
              <p className="text-sm text-lime-700 mb-4">{viewingTask.description}</p>
            )}

            <div className="space-y-3 mb-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-lime-600">Status</span>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${viewingTask.status === 'completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                  {viewingTask.status}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-lime-600">Assigned to</span>
                <span className="text-xs font-medium text-lime-900">{getMemberName(viewingTask.assigned_to || null)}</span>
              </div>
              {viewingTask.scheduled_date && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-lime-600">Date</span>
                  <span className="text-xs font-medium text-lime-900">{viewingTask.scheduled_date}</span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <button
                onClick={() => { onToggleTask(viewingTask.id); setViewingTask(null); }}
                className="flex-1 py-2 rounded-xl bg-lime-500 hover:bg-lime-600 text-white text-xs font-medium transition-colors"
              >
                {viewingTask.status === 'completed' ? 'Mark Pending' : 'Mark Done'}
              </button>
              {isAdmin && (
                <button
                  onClick={() => { onEditTask(viewingTask); setViewingTask(null); }}
                  className="py-2 px-3 rounded-xl border border-lime-300 text-lime-700 hover:bg-lime-50 text-xs font-medium transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => { onDeleteTask(viewingTask.id); setViewingTask(null); }}
                className="py-2 px-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Admin: Assign dropdown */}
            {isAdmin && (
              <div className="mt-3">
                <select
                  value={viewingTask.assigned_to || ''}
                  onChange={(e) => onAssignTask(viewingTask.id, e.target.value || null)}
                  className="w-full bg-white/80 border border-lime-200 rounded-xl px-3 py-2 text-sm text-lime-900 focus:outline-none focus:ring-2 focus:ring-lime-400"
                >
                  <option value="">Open Pool</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
