import React, { useState } from 'react';
import { Check, Clock, AlertTriangle, TrendingUp, Users, User, Shield, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Task, Member, AuthUser } from '../types/task';

interface DashboardHomeProps {
  tasks: Task[];
  members: Member[];
  currentUser: AuthUser;
}

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const MiniCalendar: React.FC<{ tasks: Task[] }> = ({ tasks }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => { setCurrentDate(new Date(year, month - 1, 1)); setSelectedDate(null); };
  const nextMonth = () => { setCurrentDate(new Date(year, month + 1, 1)); setSelectedDate(null); };

  const formatDateStr = (day: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const selectedTasks = selectedDate ? tasks.filter(t => t.scheduled_date === selectedDate) : [];

  return (
    <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-4 shadow-lg shadow-lime-500/5">
      <div className="flex items-center justify-between mb-2">
        <button onClick={prevMonth} className="p-1 rounded-md text-lime-700 hover:bg-lime-100 transition-colors">
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <h3 className="text-xs font-bold text-lime-900">{MONTHS[month]} {year}</h3>
        <button onClick={nextMonth} className="p-1 rounded-md text-lime-700 hover:bg-lime-100 transition-colors">
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 mb-1">
        {DAYS.map((day, i) => (
          <div key={i} className="text-center text-[8px] font-bold text-lime-500 py-0.5">{day}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: firstDay }).map((_, i) => (
          <div key={`e-${i}`} className="h-6" />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dateStr = formatDateStr(day);
          const dayTasks = tasks.filter(t => t.scheduled_date === dateStr);
          const hasTasks = dayTasks.length > 0;
          const isToday = dateStr === todayStr;
          const isSelected = dateStr === selectedDate;
          return (
            <button
              key={day}
              onClick={() => setSelectedDate(isSelected ? null : dateStr)}
              className={`h-6 rounded-md flex items-center justify-center text-[10px] transition-all ${
                isSelected
                  ? 'bg-lime-500 text-white font-bold shadow-sm'
                  : isToday
                  ? 'bg-lime-100 text-lime-800 font-bold border border-lime-300'
                  : hasTasks
                  ? 'bg-white/80 text-lime-900 hover:bg-lime-50 font-medium'
                  : 'text-lime-500 hover:bg-lime-50'
              }`}
            >
              <span>{day}</span>
              {hasTasks && <span className={`w-1 h-1 rounded-full ml-0.5 ${isSelected ? 'bg-white' : 'bg-lime-500'}`} />}
            </button>
          );
        })}
      </div>
      {selectedDate && (
        <div className="mt-2 pt-2 border-t border-lime-100">
          <p className="text-[9px] font-bold text-lime-700 uppercase tracking-wider mb-1">
            {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
          </p>
          {selectedTasks.length === 0 ? (
            <p className="text-[9px] text-lime-400 text-center py-1">No tasks</p>
          ) : (
            <div className="space-y-0.5">
              {selectedTasks.slice(0, 3).map(task => (
                <div key={task.id} className="flex items-center gap-1.5 p-1 rounded-md bg-white/60">
                  <div className={`w-1 h-1 rounded-full flex-shrink-0 ${task.status === 'completed' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  <p className={`text-[9px] flex-1 truncate ${task.status === 'completed' ? 'line-through text-lime-400' : 'text-lime-900'}`}>{task.title}</p>
                </div>
              ))}
              {selectedTasks.length > 3 && <p className="text-[8px] text-lime-500 text-center">+{selectedTasks.length - 3} more</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const DashboardHome: React.FC<DashboardHomeProps> = ({ tasks, members, currentUser }) => {
  const isAdmin = currentUser.role === 'admin';
  const myTasks = !isAdmin ? tasks.filter(t => t.assigned_to === currentUser.id) : tasks;
  const total = myTasks.length;
  const pending = myTasks.filter(t => t.status === 'pending').length;
  const completed = myTasks.filter(t => t.status === 'completed').length;
  const overdue = myTasks.filter(t => {
    if (t.status === 'completed' || !t.scheduled_date) return false;
    return t.scheduled_date < new Date().toISOString().split('T')[0];
  }).length;
  const highPriority = myTasks.filter(t => t.priority === 'high' && t.status === 'pending').length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  const getMemberInfo = (memberId: string | null | undefined): Member | null => {
    if (!memberId) return null;
    return members.find(m => m.id === memberId) || null;
  };

  const memberStats = members.map(m => {
    const mt = tasks.filter(t => t.assigned_to === m.id);
    return { ...m, total: mt.length, completed: mt.filter(t => t.status === 'completed').length };
  });

  const teamActivityTasks = tasks.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8);

  const renderTaskRow = (task: Task) => {
    const assignee = getMemberInfo(task.assigned_to);
    const assigneeColor = assignee?.color || '#94a3b8';
    return (
      <div key={task.id} className="flex items-center gap-3 p-3 rounded-xl bg-white/50 border border-lime-100 hover:bg-white/80 transition-colors border-l-4" style={{ borderLeftColor: assigneeColor }}>
        <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${task.status === 'completed' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
        <p className={`text-sm flex-1 truncate ${task.status === 'completed' ? 'line-through text-lime-400' : 'text-lime-900'}`}>{task.title}</p>
        {assignee && (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold"
              style={{ backgroundColor: assignee.color }}
              title={assignee.name}
            >
              {assignee.name.charAt(0)}
            </div>
            <span className="text-[10px] text-lime-600 font-medium hidden sm:inline">{assignee.name}</span>
          </div>
        )}
        <span className="text-xs text-lime-500 bg-lime-100 px-2 py-0.5 rounded-full font-medium flex-shrink-0">{task.priority}</span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner - Glass */}
      <div className="bg-white/60 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-xl shadow-lime-500/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-lg shadow-lg" style={{ backgroundColor: currentUser.color }}>
              {currentUser.name.charAt(0)}
            </div>
            <div>
              <h2 className="text-lg font-bold text-lime-900">Welcome, {currentUser.name}</h2>
              <p className="text-sm text-lime-600 flex items-center gap-1.5">
                {isAdmin ? (
                  <><Shield className="w-3.5 h-3.5 text-lime-500" /> Admin - Full team overview</>
                ) : (
                  <><User className="w-3.5 h-3.5 text-lime-500" /> Member - Your tasks</>
                )}
              </p>
            </div>
          </div>
          {isAdmin && tasks.length > 0 && (
            <button
              onClick={() => { if (confirm('Delete ALL tasks? This cannot be undone.')) window.location.reload(); }}
              className="px-3 py-1.5 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 text-xs font-medium transition-colors flex-shrink-0"
            >
              Clear All Tasks
            </button>
          )}
        </div>
      </div>

      {/* Stat Cards - Glass */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: isAdmin ? 'Total Tasks' : 'My Tasks', value: total, icon: TrendingUp, color: 'from-lime-400 to-green-500' },
          { label: 'Pending', value: pending, icon: Clock, color: 'from-yellow-400 to-amber-500' },
          { label: 'Completed', value: completed, icon: Check, color: 'from-emerald-400 to-teal-500' },
          { label: 'Overdue', value: overdue, icon: AlertTriangle, color: 'from-red-400 to-rose-500' },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div key={i} className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-4 shadow-lg shadow-lime-500/5 hover:shadow-xl hover:shadow-lime-500/10 transition-all">
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center mb-3 shadow-md`}>
                <Icon className="w-4 h-4 text-white" />
              </div>
              <p className="text-2xl font-bold text-lime-900">{stat.value}</p>
              <p className="text-xs text-lime-600 font-medium">{stat.label}</p>
            </div>
          );
        })}
      </div>

      {/* Progress + Mini Calendar row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Progress - Glass */}
        <div className="sm:col-span-2 bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-lg shadow-lime-500/5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-lime-900">Progress</h3>
            <span className="text-sm font-bold text-green-600">{completionRate}%</span>
          </div>
          <div className="w-full h-3 bg-lime-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-lime-400 to-green-500 rounded-full transition-all duration-700" style={{ width: `${completionRate}%` }} />
          </div>
          <p className="text-xs text-lime-600 mt-2">{highPriority} high priority tasks remaining</p>

          {/* Admin: Team Progress - Glass */}
          {isAdmin && (
            <div className="mt-4 pt-4 border-t border-lime-100">
              <div className="flex items-center gap-2 mb-3">
                <Users className="w-3.5 h-3.5 text-green-600" />
                <h3 className="text-xs font-bold text-lime-900">Team Progress</h3>
              </div>
              <div className="space-y-3">
                {memberStats.map((m) => {
                  const rate = m.total > 0 ? Math.round((m.completed / m.total) * 100) : 0;
                  return (
                    <div key={m.id} className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[10px] font-bold shadow-md" style={{ backgroundColor: m.color }}>
                        {m.name.charAt(0)}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-0.5">
                          <p className="text-xs font-semibold text-lime-900">{m.name}</p>
                          <span className="text-[10px] text-lime-600 font-medium">{m.completed}/{m.total}</span>
                        </div>
                        <div className="w-full h-2 bg-lime-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${rate}%`, backgroundColor: m.color }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Member: My Tasks - Glass */}
          {!isAdmin && myTasks.length > 0 && (
            <div className="mt-4 pt-4 border-t border-lime-100">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-3.5 h-3.5 text-green-600" />
                <h3 className="text-xs font-bold text-lime-900">My Recent Tasks</h3>
              </div>
              <div className="space-y-1">
                {myTasks.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5).map((task) => (
                  <div key={task.id} className="flex items-center gap-2 p-2 rounded-lg bg-white/50 border border-lime-100 hover:bg-white/80 transition-colors">
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${task.status === 'completed' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                    <p className={`text-xs flex-1 truncate ${task.status === 'completed' ? 'line-through text-lime-400' : 'text-lime-900'}`}>{task.title}</p>
                    <span className="text-[9px] text-lime-500 bg-lime-100 px-1.5 py-0.5 rounded-full font-medium">{task.priority}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Mini Calendar */}
        <MiniCalendar tasks={isAdmin ? tasks : myTasks} />
      </div>

      {/* Admin: Team Activity - Glass */}
      {isAdmin && tasks.length > 0 && (
        <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-lg shadow-lime-500/5">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-green-600" />
            <h3 className="text-sm font-bold text-lime-900">Team Activity</h3>
          </div>
          <div className="space-y-2">
            {teamActivityTasks.map(renderTaskRow)}
          </div>
        </div>
      )}
    </div>
  );
};
