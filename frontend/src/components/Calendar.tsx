import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Check, Clock3 } from 'lucide-react';
import type { Task } from '../types/task';

interface CalendarProps {
  tasks: Task[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const Calendar: React.FC<CalendarProps> = ({ tasks, onToggle, onDelete }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDate(null);
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDate(null);
  };

  const getTasksForDate = (dateStr: string) => {
    return tasks.filter(t => t.scheduled_date === dateStr);
  };

  const formatDateStr = (day: number) => {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const selectedTasks = selectedDate ? getTasksForDate(selectedDate) : [];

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
    high: 'text-red-700 bg-red-50 border-red-300',
    medium: 'text-yellow-700 bg-yellow-50 border-yellow-300',
    low: 'text-lime-700 bg-lime-50 border-lime-300',
  };

  const categoryColors: Record<string, string> = {
    study: 'text-blue-700 bg-blue-50',
    work: 'text-purple-700 bg-purple-50',
    health: 'text-emerald-700 bg-emerald-50',
    finance: 'text-amber-700 bg-amber-50',
    personal: 'text-rose-700 bg-rose-50',
    general: 'text-lime-700 bg-lime-50',
  };

  return (
    <div className="space-y-4">
      {/* Calendar Grid - Glass */}
      <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-5 shadow-lg shadow-lime-500/5">
        {/* Month Navigation */}
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={prevMonth}
            className="p-2 rounded-xl text-lime-700 hover:text-lime-900 hover:bg-lime-100 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="text-sm font-bold text-lime-900">
            {MONTHS[month]} {year}
          </h3>
          <button
            onClick={nextMonth}
            className="p-2 rounded-xl text-lime-700 hover:text-lime-900 hover:bg-lime-100 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Day Headers */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {DAYS.map(day => (
            <div key={day} className="text-center text-[10px] font-bold text-lime-600 py-1">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Days */}
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: firstDay }).map((_, i) => (
            <div key={`empty-${i}`} className="aspect-square" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateStr = formatDateStr(day);
            const dayTasks = getTasksForDate(dateStr);
            const hasTasks = dayTasks.length > 0;
            const isToday = dateStr === todayStr;
            const isSelected = dateStr === selectedDate;

            return (
              <button
                key={day}
                onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center text-xs transition-all relative ${
                  isSelected
                    ? 'bg-lime-500 text-white font-bold shadow-md shadow-lime-500/30'
                    : isToday
                    ? 'bg-lime-100 text-lime-800 font-bold border border-lime-300'
                    : hasTasks
                    ? 'bg-white/80 text-lime-900 hover:bg-lime-50 font-medium'
                    : 'text-lime-600 hover:bg-lime-50'
                }`}
              >
                <span>{day}</span>
                {hasTasks && (
                  <div className="flex gap-0.5 mt-0.5">
                    {dayTasks.slice(0, 3).map((_, idx) => (
                      <span key={idx} className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-lime-500'}`} />
                    ))}
                    {dayTasks.length > 3 && (
                      <span className={`text-[8px] ${isSelected ? 'text-white' : 'text-lime-600'}`}>+</span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Date Tasks */}
      {selectedDate && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-lime-700 uppercase tracking-wider">
            Tasks for {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
          </h4>

          {selectedTasks.length === 0 ? (
            <p className="text-xs text-lime-500 text-center py-4">No tasks for this day</p>
          ) : (
            <div className="space-y-2">
              {selectedTasks.map((task) => (
                <article
                  key={task.id}
                  className={`group flex items-start gap-3 p-3 rounded-2xl border transition-all ${
                    task.status === 'completed'
                      ? 'bg-lime-50/50 border-lime-200/50 opacity-60'
                      : 'bg-white/80 backdrop-blur-xl border-lime-200/60 hover:border-lime-300'
                  }`}
                >
                  <button
                    onClick={() => onToggle(task.id)}
                    className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                      task.status === 'completed'
                        ? 'bg-lime-500 border-lime-500'
                        : 'border-lime-400 hover:border-lime-500'
                    }`}
                  >
                    {task.status === 'completed' && <Check className="w-3 h-3 text-white" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <h3 className={`text-sm font-semibold truncate ${task.status === 'completed' ? 'line-through text-lime-400' : 'text-lime-900'}`}>
                      {task.title}
                    </h3>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-lime-600">
                      {task.scheduled_time && (
                        <>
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

                  <button
                    onClick={() => onDelete(task.id)}
                    className="p-1.5 rounded-lg text-lime-400 hover:text-red-500 hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100"
                    aria-label={`Delete ${task.title}`}
                  >
                    <span className="text-xs">×</span>
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
