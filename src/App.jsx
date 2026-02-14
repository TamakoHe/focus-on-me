import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Plus, Trash2, Check, Coffee, Zap, Shield, Heart, HeartHandshake,
  ArrowUpRight, Ban, ChevronDown, ChevronUp, Save, 
  Download, Upload, Calendar as CalendarIcon, ListTodo, FileText, 
  ChevronLeft, ChevronRight, X, Activity, Repeat, CalendarDays, LogOut
} from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import Login from './components/Login';

// 重复类型
const REPEAT_TYPES = {
  once: { label: '仅一次', short: '一次' },
  daily: { label: '每天', short: '每日' },
  weekly: { label: '每周', short: '每周' },
  monthly: { label: '每月', short: '每月' }
};

const getISODate = (date) => date.toISOString().split('T')[0];

// 周 key：YYYY-Www
function getWeekKey(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  const y = monday.getFullYear();
  const w = Math.ceil((monday.getDate() + new Date(y, monday.getMonth(), 0).getDate()) / 7);
  return `${y}-W${String(Math.min(w, 52)).padStart(2, '0')}`;
}
function getMonthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// 迁移旧数据：补全 repeatType 与完成记录数组
function migrateTask(t) {
  const task = { ...t };
  if (task.repeatType == null) task.repeatType = 'once';
  if (task.repeatType !== 'once') {
    if (!Array.isArray(task.completedDates)) task.completedDates = [];
    if (!Array.isArray(task.completedWeeks)) task.completedWeeks = [];
    if (!Array.isArray(task.completedMonths)) task.completedMonths = [];
  }
  if (!Array.isArray(task.subtasks)) task.subtasks = [];
  if (!Array.isArray(task.logs)) task.logs = [];
  return task;
}

export default function App() {
  const { user, loading, logout, loadTasks, saveTasks, requiresAuth } = useAuth();

  // --- State Management ---
  const [tasks, setTasks] = useState([]);
  const [tasksLoaded, setTasksLoaded] = useState(false);

  const [newTask, setNewTask] = useState('');
  const [activeCategory, setActiveCategory] = useState('self');
  const [expandedTaskId, setExpandedTaskId] = useState(null);
  const [newTaskRepeatType, setNewTaskRepeatType] = useState('once');
  
  const [listViewDate, setListViewDate] = useState(() => getISODate(new Date()));
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);

  const fileInputRef = useRef(null);
  const saveTimeoutRef = useRef(null);

  // 所有 Hooks 必须在条件 return 之前调用，否则会违反 Hooks 规则
  // 登录后从服务器加载任务
  useEffect(() => {
    if (tasksLoaded) return;
    if (requiresAuth && !user) return;
    let cancelled = false;
    loadTasks().then((loaded) => {
      if (!cancelled && Array.isArray(loaded)) {
        setTasks(loaded.map(migrateTask));
        setTasksLoaded(true);
      }
    });
    return () => { cancelled = true; };
  }, [user, tasksLoaded, loadTasks, requiresAuth]);

  // 任务变更时防抖保存到云端或 localStorage
  useEffect(() => {
    if (!tasksLoaded) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveTasks(tasks);
      saveTimeoutRef.current = null;
    }, 800);
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [tasks, tasksLoaded, saveTasks]);

  // 以下 useMemo 必须在条件 return 之前调用
  const tasksForViewDate = useMemo(() => tasks, [tasks]);
  const dailyActivity = useMemo(() => {
    const activity = {};
    tasks.forEach(task => {
      if (task.repeatType === 'once' && task.completed && task.completedAt) {
        const date = task.completedAt.split('T')[0];
        if (!activity[date]) activity[date] = { score: 0, items: [] };
        activity[date].score += 5;
        activity[date].items.push({ type: 'task', content: task.text, category: task.category });
      }
      if (task.repeatType === 'daily' && task.completedDates?.length) {
        task.completedDates.forEach(date => {
          if (!activity[date]) activity[date] = { score: 0, items: [] };
          activity[date].score += 5;
          activity[date].items.push({ type: 'task', content: task.text, category: task.category });
        });
      }
      if (task.repeatType === 'weekly' && task.completedWeeks?.length) {
        task.completedWeeks.forEach(wk => {
          const [y, w] = wk.split('-W').map(Number);
          const jan1 = new Date(y, 0, 1);
          const mon = jan1.getDay() === 0 ? 7 : jan1.getDay();
          const firstMonday = new Date(y, 0, 1 + (8 - mon));
          const d = new Date(firstMonday);
          d.setDate(firstMonday.getDate() + (w - 1) * 7);
          const date = getISODate(d);
          if (!activity[date]) activity[date] = { score: 0, items: [] };
          activity[date].score += 5;
          activity[date].items.push({ type: 'task', content: task.text, category: task.category });
        });
      }
      if (task.repeatType === 'monthly' && task.completedMonths?.length) {
        task.completedMonths.forEach(mo => {
          const date = `${mo}-01`;
          if (!activity[date]) activity[date] = { score: 0, items: [] };
          activity[date].score += 5;
          activity[date].items.push({ type: 'task', content: task.text, category: task.category });
        });
      }
      task.subtasks?.forEach(st => {
        if (st.completed && st.completedAt) {
          const date = st.completedAt.split('T')[0];
          if (!activity[date]) activity[date] = { score: 0, items: [] };
          activity[date].score += 2;
          activity[date].items.push({ type: 'subtask', content: st.text, parent: task.text, category: task.category });
        }
      });
      task.logs?.forEach(log => {
        if (log.createdAt) {
          const date = log.createdAt.split('T')[0];
          if (!activity[date]) activity[date] = { score: 0, items: [] };
          activity[date].score += 1;
          activity[date].items.push({ type: 'log', content: log.content, parent: task.text, category: task.category });
        }
      });
    });
    return activity;
  }, [tasks]);

  // 需要登录且未登录：显示登录页（条件 return 放在所有 Hooks 之后）
  if (requiresAuth && !user && !loading) {
    return <Login />;
  }
  if (requiresAuth && loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500 flex items-center gap-2">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          加载中…
        </div>
      </div>
    );
  }

  // --- Configuration ---
  const categories = {
    self: { label: '投资自己', icon: Heart, color: 'bg-rose-100 text-rose-600', border: 'border-rose-200' },
    work: { label: '搞事业/科研', icon: Zap, color: 'bg-indigo-100 text-indigo-600', border: 'border-indigo-200' },
    boundary: { label: '心理结界', icon: Shield, color: 'bg-emerald-100 text-emerald-600', border: 'border-emerald-200' },
    love: { label: '好好爱爱我的人', icon: HeartHandshake, color: 'bg-amber-100 text-amber-600', border: 'border-amber-200' }
  };

  // --- Helper Functions ---
  const formatDisplayDate = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' });
  };

  // 判断任务在指定日期的完成状态（用于列表展示与勾选）
  const isTaskCompletedForDate = (task, dateStr) => {
    if (task.repeatType === 'once') {
      if (!task.completed || !task.completedAt) return false;
      const completionDate = task.completedAt.split('T')[0];
      return dateStr >= completionDate; // 完成日及之后都显示为已完成，不会变成「每天可勾选」
    }
    if (task.repeatType === 'daily') return (task.completedDates || []).includes(dateStr);
    if (task.repeatType === 'weekly') return (task.completedWeeks || []).includes(getWeekKey(dateStr));
    if (task.repeatType === 'monthly') return (task.completedMonths || []).includes(getMonthKey(dateStr));
    return false;
  };

  // --- Calendar Logic ---
  const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  // 点击日历任意一天：跳转到该日视图并打开当日详情弹窗（不再卡死）
  const handleCalendarDateClick = (dateStr) => {
    setListViewDate(dateStr);
    setSelectedDate(dateStr);
  };

  const renderCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    const todayStr = getISODate(new Date());

    const days = [];
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-8 md:h-10 w-full"></div>);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = getISODate(new Date(year, month, d));
      const data = dailyActivity[dateStr];
      const hasActivity = data && data.score > 0;
      const isToday = dateStr === todayStr;
      const isListViewDate = dateStr === listViewDate;
      
      let bgClass = 'bg-white hover:bg-gray-50';
      if (isToday) bgClass = 'bg-blue-50 font-bold border-blue-200';
      if (hasActivity) {
        if (data.score >= 10) bgClass = 'bg-green-200 hover:bg-green-300 text-green-900 font-medium';
        else if (data.score >= 5) bgClass = 'bg-green-100 hover:bg-green-200 text-green-800';
        else bgClass = 'bg-gray-100 hover:bg-gray-200 text-gray-700';
      }

      days.push(
        <button
          key={d}
          type="button"
          onClick={() => handleCalendarDateClick(dateStr)}
          className={`h-8 md:h-10 w-full rounded-lg flex items-center justify-center text-xs md:text-sm transition-all relative ${bgClass}
            ${selectedDate === dateStr || isListViewDate ? 'ring-2 ring-blue-500 z-10' : ''}
          `}
        >
          {d}
          {hasActivity && (
            <span className="absolute bottom-1 w-1 h-1 rounded-full bg-current opacity-50"></span>
          )}
        </button>
      );
    }
    return days;
  };

  // --- Task Actions (Updated with Timestamps & Repeat) ---
  const addTask = (e) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    const task = {
      id: Date.now(),
      text: newTask,
      category: activeCategory,
      repeatType: newTaskRepeatType,
      completed: false,
      completedAt: null,
      completedDates: [],
      completedWeeks: [],
      completedMonths: [],
      subtasks: [],
      logs: []
    };
    setTasks([task, ...tasks]);
    setNewTask('');
  };

  const toggleTask = (id) => {
    setTasks(tasks.map(t => {
      if (t.id !== id) return t;
      const isCompletedForView = isTaskCompletedForDate(t, listViewDate);
      if (t.repeatType === 'once') {
        const isCompleting = !isCompletedForView;
        return { 
          ...t, 
          completed: isCompleting,
          completedAt: isCompleting ? new Date().toISOString() : null
        };
      }
      if (t.repeatType === 'daily') {
        const arr = [...(t.completedDates || [])];
        const idx = arr.indexOf(listViewDate);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(listViewDate);
        return { ...t, completedDates: arr };
      }
      if (t.repeatType === 'weekly') {
        const key = getWeekKey(listViewDate);
        const arr = [...(t.completedWeeks || [])];
        const idx = arr.indexOf(key);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(key);
        return { ...t, completedWeeks: arr };
      }
      if (t.repeatType === 'monthly') {
        const key = getMonthKey(listViewDate);
        const arr = [...(t.completedMonths || [])];
        const idx = arr.indexOf(key);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(key);
        return { ...t, completedMonths: arr };
      }
      return t;
    }));
  };

  const addSubtask = (taskId, text) => {
    if (!text.trim()) return;
    setTasks(tasks.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          subtasks: [...t.subtasks, { 
            id: Date.now(), 
            text, 
            completed: false,
            completedAt: null 
          }]
        };
      }
      return t;
    }));
  };

  const toggleSubtask = (taskId, subtaskId) => {
    setTasks(tasks.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          subtasks: t.subtasks.map(st => {
            if (st.id === subtaskId) {
               const isCompleting = !st.completed;
               return { 
                 ...st, 
                 completed: isCompleting,
                 completedAt: isCompleting ? new Date().toISOString() : null
               };
            }
            return st;
          })
        };
      }
      return t;
    }));
  };

  const addLog = (taskId, content) => {
    if (!content.trim()) return;
    setTasks(tasks.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          logs: [{ 
            id: Date.now(), 
            createdAt: new Date().toISOString(), 
            content 
          }, ...t.logs]
        };
      }
      return t;
    }));
  };

  // Other actions remain same but need to be present
  const deleteTask = (id) => {
    if (window.confirm('确定要删除这个计划吗？')) setTasks(tasks.filter(t => t.id !== id));
  };
  const deleteSubtask = (taskId, subtaskId) => {
    setTasks(tasks.map(t => t.id === taskId ? { ...t, subtasks: t.subtasks.filter(st => st.id !== subtaskId) } : t));
  };
  const deleteLog = (taskId, logId) => {
    setTasks(tasks.map(t => t.id === taskId ? { ...t, logs: t.logs.filter(l => l.id !== logId) } : t));
  };
  const toggleExpand = (id) => setExpandedTaskId(expandedTaskId === id ? null : id);

  // --- Export/Import ---
  const exportData = () => {
    const dataStr = JSON.stringify(tasks, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `focus_on_me_backup_${getISODate(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const triggerImport = () => fileInputRef.current.click();
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const importedData = JSON.parse(event.target.result);
        if (Array.isArray(importedData)) {
          setTasks(importedData.map(migrateTask));
          alert('数据加载成功！历史能量已恢复。');
        } else {
          alert('文件格式不正确。');
        }
      } catch {
        alert('无法解析文件。');
      }
    };
    reader.readAsText(file);
  };

  const setTaskRepeatType = (taskId, repeatType) => {
    setTasks(tasks.map(t => t.id === taskId ? { ...t, repeatType } : t));
  };

  const clearAllData = () => {
    if (!window.confirm('确定要清除所有本地数据吗？清除后无法恢复，建议先备份。')) return;
    if (!window.confirm('再次确认：将删除所有任务与记录，且无法撤销。确定继续？')) return;
    localStorage.removeItem('focusOnMeData');
    setTasks([]);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans selection:bg-blue-100 pb-20 sm:pb-24 md:pb-20">
      <div className="max-w-3xl mx-auto px-3 py-4 sm:px-4 sm:py-5 md:px-6 md:py-6">
        
        {/* Header Section：移动端紧凑、桌面端舒展 */}
        <header className="mb-4 sm:mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-0.5 sm:mb-1 tracking-tight truncate">
              Focus On Me <span className="text-blue-600">Calendar</span>
            </h1>
            <p className="text-gray-500 text-xs sm:text-sm">
              每一天都是新的开始，每一分能量都算数。
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-2 shrink-0">
             <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              className="hidden" 
              accept=".json"
            />
            <button onClick={triggerImport} className="flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 bg-white border border-gray-200 rounded-lg text-xs sm:text-sm text-gray-600 hover:bg-gray-50 hover:text-blue-600 transition-colors shadow-sm">
              <Upload size={14} /> <span className="hidden sm:inline">导入</span>
            </button>
            <button onClick={exportData} className="flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 bg-white border border-gray-200 rounded-lg text-xs sm:text-sm text-gray-600 hover:bg-gray-50 hover:text-blue-600 transition-colors shadow-sm">
              <Download size={14} /> <span className="hidden sm:inline">备份</span>
            </button>
            <button onClick={clearAllData} className="flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 bg-white border border-gray-200 rounded-lg text-xs text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors shadow-sm">
              <Trash2 size={14} /> <span className="hidden sm:inline">清除数据</span>
            </button>
            {requiresAuth && user && (
              <button onClick={logout} className="flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 bg-white border border-gray-200 rounded-lg text-xs text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors shadow-sm" title="退出登录">
                <LogOut size={14} /> <span className="hidden sm:inline">退出</span>
              </button>
            )}
          </div>
        </header>

        {/* Energy Calendar Widget：移动端更紧凑 */}
        <div className="bg-white rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 mb-6 sm:mb-8 overflow-hidden">
          <div className="p-3 sm:p-4 border-b border-gray-50 flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center bg-gray-50/50">
            <h2 className="font-bold text-gray-700 flex items-center gap-2 text-sm sm:text-base">
              <Activity size={18} className="text-blue-500 shrink-0" />
              能量日历
            </h2>
            <div className="flex items-center justify-between sm:justify-end gap-2">
              <div className="flex items-center gap-0.5 sm:gap-1 bg-white rounded-lg p-1 border border-gray-200">
                <button onClick={prevMonth} className="p-1.5 sm:p-1 hover:bg-gray-100 rounded" aria-label="上月"><ChevronLeft size={16} /></button>
                <span className="text-xs sm:text-sm font-medium w-20 sm:w-24 text-center truncate">
                  {currentDate.toLocaleString('zh-CN', { year: 'numeric', month: 'long' })}
                </span>
                <button onClick={nextMonth} className="p-1.5 sm:p-1 hover:bg-gray-100 rounded" aria-label="下月"><ChevronRight size={16} /></button>
              </div>
            </div>
          </div>
          
          <div className="p-3 sm:p-4">
            <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1 sm:mb-2 text-center text-[10px] sm:text-xs font-medium text-gray-400">
              <div>日</div><div>一</div><div>二</div><div>三</div><div>四</div><div>五</div><div>六</div>
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {renderCalendar()}
            </div>
            <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-end gap-2 sm:gap-3 text-[10px] sm:text-xs text-gray-400">
              <span className="flex items-center gap-1"><div className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-gray-100 rounded"></div> 无活动</span>
              <span className="flex items-center gap-1"><div className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-green-100 rounded"></div> 蓄力中</span>
              <span className="flex items-center gap-1"><div className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-green-200 rounded"></div> 能量满满</span>
            </div>
          </div>
        </div>

        {/* Input Section (Sticky)：移动端更紧凑、分区可横向滑动 */}
        <div className="bg-white p-1 sm:p-1 rounded-xl sm:rounded-2xl shadow-lg shadow-gray-200/50 mb-4 sm:mb-6 border border-gray-100 sticky top-2 sm:top-4 z-10">
          <div className="flex p-1.5 sm:p-2 gap-1.5 sm:gap-2 mb-1.5 sm:mb-2 overflow-x-auto no-scrollbar scrollbar-hide pb-0.5">
            {Object.entries(categories).map(([key, config]) => {
              const Icon = config.icon;
              const isActive = activeCategory === key;
              return (
                <button
                  key={key}
                  onClick={() => setActiveCategory(key)}
                  className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm font-medium transition-all duration-200 whitespace-nowrap shrink-0
                    ${isActive 
                      ? `${config.color} shadow-sm ring-1 ring-inset ${config.border}` 
                      : 'text-gray-500 hover:bg-gray-50'}`}
                >
                  <Icon size={14} className="sm:w-4 sm:h-4 shrink-0" />
                  {config.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-1.5 sm:gap-2 px-1.5 sm:px-2 mb-1.5 sm:mb-2">
            <span className="text-[10px] sm:text-xs text-gray-400 flex items-center gap-1 self-center">
              <Repeat size={12} /> 重复
            </span>
            {Object.entries(REPEAT_TYPES).map(([key, { label }]) => (
              <button
                key={key}
                type="button"
                onClick={() => setNewTaskRepeatType(key)}
                className={`px-2 py-1 sm:px-3 sm:py-1.5 rounded-md sm:rounded-lg text-[10px] sm:text-xs font-medium transition-colors
                  ${newTaskRepeatType === key ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <form onSubmit={addTask} className="flex gap-1.5 sm:gap-2 p-1.5 sm:p-2">
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder={`在"${categories[activeCategory].label}"里添加...`}
              className="flex-1 min-w-0 px-3 py-2.5 sm:px-4 sm:py-3 bg-gray-50 rounded-lg sm:rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-100 text-sm sm:text-base text-gray-700 placeholder-gray-400 transition-all"
            />
            <button 
              type="submit"
              disabled={!newTask.trim()}
              className="bg-gray-900 hover:bg-black text-white p-2.5 sm:p-3 rounded-lg sm:rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md shrink-0"
            >
              <Plus size={20} />
            </button>
          </form>
        </div>

        {/* 列表视图日期：移动端可换行 */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-3 sm:mb-4 px-0.5 sm:px-1">
          <h2 className="font-semibold text-gray-700 flex items-center gap-2 text-sm sm:text-base min-w-0 truncate">
            <CalendarDays size={18} className="text-blue-500 shrink-0" />
            <span className="truncate">{listViewDate === getISODate(new Date()) ? '今日任务' : `${new Date(listViewDate).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', year: 'numeric' })} 的任务`}</span>
          </h2>
          {listViewDate !== getISODate(new Date()) && (
            <button
              type="button"
              onClick={() => { setListViewDate(getISODate(new Date())); setSelectedDate(null); }}
              className="text-xs sm:text-sm text-blue-600 font-medium hover:text-blue-700 px-3 py-2 sm:py-1.5 rounded-lg hover:bg-blue-50 w-full sm:w-auto shrink-0"
            >
              回到今天
            </button>
          )}
        </div>

        {/* 本日能量进度条：移动端更紧凑 */}
        {listViewDate === getISODate(new Date()) && (() => {
          const todayStr = getISODate(new Date());
          const todayScore = dailyActivity[todayStr]?.score ?? 0;
          const n = tasks.length; // 本日任务数量
          const maxEnergy = n > 0 ? n * 5 : 1; // 按任务数估算满能量（每任务最多 5 分），避免除零
          const percent = n === 0 ? 0 : Math.min(100, Math.round((todayScore / maxEnergy) * 100));
          return (
            <div className="mb-4 sm:mb-6 bg-white rounded-xl border border-gray-100 p-3 sm:p-4 shadow-sm">
              <div className="flex items-center justify-between mb-1.5 sm:mb-2">
                <span className="text-xs sm:text-sm font-medium text-gray-700 flex items-center gap-1.5 sm:gap-2">
                  <Activity size={14} className="sm:w-4 sm:h-4 text-amber-500 shrink-0" />
                  本日能量
                </span>
                <span className="text-xs sm:text-sm text-gray-500">
                  {todayScore} / {n}
                </span>
              </div>
              <div className="h-2.5 sm:h-3 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })()}

        {/* Task Lists：移动端卡片更紧凑 */}
        <div className="space-y-3 sm:space-y-4">
          {tasksForViewDate.length === 0 && (
            <div className="text-center py-8 sm:py-10 text-gray-400 px-4">
              <Coffee size={40} className="sm:w-12 sm:h-12 mx-auto mb-2 sm:mb-3 opacity-20" />
              <p className="text-sm sm:text-base">这里很安静。开始规划你的新生活吧。</p>
            </div>
          )}

          {tasksForViewDate.map(task => {
            const config = categories[task.category];
            const Icon = config.icon;
            const isExpanded = expandedTaskId === task.id;
            const completedForView = isTaskCompletedForDate(task, listViewDate);
            
            const subtaskTotal = task.subtasks ? task.subtasks.length : 0;
            const subtaskCompleted = task.subtasks ? task.subtasks.filter(st => st.completed).length : 0;

            return (
              <div 
                key={task.id}
                className={`bg-white rounded-lg sm:rounded-xl border transition-all duration-300 overflow-hidden
                  ${completedForView ? 'border-gray-100 bg-gray-50/50' : 'border-gray-100 hover:border-blue-200 hover:shadow-md'}
                  ${isExpanded ? 'ring-2 ring-blue-50 border-blue-200 shadow-md' : ''}
                `}
              >
                {/* Main Task Row：移动端加大点击区域 */}
                <div className="flex items-center gap-2 sm:gap-3 p-3 sm:p-4 cursor-pointer min-h-[44px] sm:min-h-0 active:bg-gray-50/50" onClick={() => toggleExpand(task.id)}>
                  <div onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => toggleTask(task.id)}
                      className={`flex-shrink-0 h-6 w-6 rounded-full border-2 flex items-center justify-center transition-colors
                        ${completedForView 
                          ? 'bg-green-500 border-green-500 text-white' 
                          : 'border-gray-300 hover:border-blue-400 text-transparent'}`}
                    >
                      <Check size={14} strokeWidth={3} />
                    </button>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className={`text-base font-medium truncate transition-all duration-300 ${completedForView ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                      {task.text}
                    </p>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md ${config.color} bg-opacity-10`}>
                        <Icon size={10} />
                        {config.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-gray-100 text-gray-500">
                        <Repeat size={10} />
                        {REPEAT_TYPES[task.repeatType]?.short || '一次'}
                      </span>
                      {(subtaskTotal > 0 || (task.logs && task.logs.length > 0)) && (
                         <div className="flex items-center gap-2 text-xs text-gray-400">
                            {subtaskTotal > 0 && <span className="flex items-center gap-1"><ListTodo size={10} /> {subtaskCompleted}/{subtaskTotal}</span>}
                            {task.logs && task.logs.length > 0 && <span className="flex items-center gap-1"><FileText size={10} /> {task.logs.length}</span>}
                         </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-gray-300">
                    {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </div>
                </div>

                {/* Expanded Detail View */}
                {isExpanded && (
                  <div className="bg-gray-50 border-t border-gray-100 p-4 animate-fadeIn">
                    {/* 频率 / 重复方式（可在此修改） */}
                    <div className="mb-6">
                      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <Repeat size={14} /> 频率
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(REPEAT_TYPES).map(([key, { label }]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setTaskRepeatType(task.id, key)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors
                              ${task.repeatType === key ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-200' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Subtasks Section */}
                    <div className="mb-6">
                      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <ListTodo size={14} /> 执行步骤
                      </h3>
                      <div className="space-y-2 mb-3">
                        {task.subtasks && task.subtasks.map(st => (
                          <div key={st.id} className="flex items-center gap-2 group">
                             <button
                                onClick={() => toggleSubtask(task.id, st.id)}
                                className={`flex-shrink-0 h-4 w-4 rounded border flex items-center justify-center transition-colors
                                  ${st.completed ? 'bg-blue-500 border-blue-500 text-white' : 'border-gray-300 bg-white hover:border-blue-400'}`}
                              >
                                {st.completed && <Check size={10} strokeWidth={3} />}
                              </button>
                              <span className={`text-sm flex-1 ${st.completed ? 'text-gray-400 line-through' : 'text-gray-700'}`}>
                                {st.text}
                              </span>
                              <button onClick={() => deleteSubtask(task.id, st.id)} className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Trash2 size={14} />
                              </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="添加步骤..."
                          className="flex-1 px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-300"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              addSubtask(task.id, e.target.value);
                              e.target.value = '';
                            }
                          }}
                        />
                      </div>
                    </div>

                    {/* Daily Logs Section */}
                    <div className="mb-4">
                       <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <FileText size={14} /> 进度日志
                      </h3>
                      <div className="space-y-3 mb-3">
                         {task.logs && task.logs.map(log => (
                           <div key={log.id} className="bg-white p-3 rounded-lg border border-gray-200 text-sm relative group">
                             <div className="text-xs text-blue-500 font-medium mb-1">
                               {log.createdAt ? formatDisplayDate(log.createdAt) : log.date}
                             </div>
                             <div className="text-gray-700 whitespace-pre-wrap">{log.content}</div>
                             <button onClick={() => deleteLog(task.id, log.id)} className="absolute top-2 right-2 text-gray-200 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Trash2 size={12} />
                              </button>
                           </div>
                         ))}
                      </div>
                      <div className="flex gap-2 items-start">
                        <textarea
                          placeholder="记录一下此刻的想法..."
                          className="flex-1 px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-300 min-h-[60px]"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              addLog(task.id, e.target.value);
                              e.target.value = '';
                            }
                          }}
                        />
                         <button onClick={() => deleteTask(task.id)} className="mt-1 p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                           <Trash2 size={16} />
                         </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        
        {/* Modal for Daily Summary：移动端全宽、底部留白 */}
        {selectedDate && (
          <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 pb-[env(safe-area-inset-bottom)]" onClick={() => setSelectedDate(null)}>
            <div className="bg-white w-full max-w-md max-h-[90vh] sm:max-h-[85vh] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-fadeIn flex flex-col" onClick={e => e.stopPropagation()}>
              <div className="p-3 sm:p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
                <h3 className="font-bold text-base sm:text-lg text-gray-800 truncate pr-2">
                  {new Date(selectedDate).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })} 的能量
                </h3>
                <button onClick={() => setSelectedDate(null)} className="p-2 -m-2 hover:bg-gray-200 rounded-full text-gray-500 touch-manipulation" aria-label="关闭"><X size={20} /></button>
              </div>
              <div className="p-3 sm:p-4 max-h-[60vh] sm:max-h-[50vh] overflow-y-auto overscroll-contain">
                {!dailyActivity[selectedDate] ? (
                  <div className="text-center py-8 text-gray-400">这一天你休息了，或者专注于内心了。</div>
                ) : (
                  <div className="space-y-4">
                    {dailyActivity[selectedDate].items.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-3 pb-3 border-b border-gray-50 last:border-0">
                        <div className={`mt-1 p-1.5 rounded-full ${categories[item.category].color} bg-opacity-20`}>
                           {item.type === 'task' && <Check size={12} />}
                           {item.type === 'subtask' && <ListTodo size={12} />}
                           {item.type === 'log' && <FileText size={12} />}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-800">
                            {item.type === 'task' ? '完成了主计划' : item.type === 'subtask' ? '完成了步骤' : '记录了日志'}
                          </div>
                          <div className="text-sm text-gray-600 mt-0.5">
                            {item.content}
                          </div>
                          {item.parent && <div className="text-xs text-gray-400 mt-1">所属: {item.parent}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="p-3 sm:p-4 bg-gray-50 text-center shrink-0 pb-[env(safe-area-inset-bottom)] sm:pb-4">
                 <button onClick={() => setSelectedDate(null)} className="text-sm text-blue-600 font-medium hover:text-blue-700 py-2 px-4 touch-manipulation">关闭</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}