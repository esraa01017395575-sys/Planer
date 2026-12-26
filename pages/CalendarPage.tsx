import React, { useState, useMemo } from 'react';
import {
  format,
  startOfWeek,
  endOfWeek,
  addDays,
  addWeeks,
  subWeeks,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  isSameDay,
  isSameMonth,
  parseISO,
} from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, X, Trash2, Clock, Calendar as CalendarIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppContext } from '../context/AppContext';
import { useGetTasks, useUpdateTask, useCreateTask, useCalendarEvents, CalendarEventRecord } from '../lib/hooks';

type CalendarView = 'month' | 'week' | 'day' | 'plot';
type CalendarEventItem = CalendarEventRecord;

const EVENT_COLORS = [
  { id: 'walnut', bg: '#8e6b4f', text: '#fcfaf5' },
  { id: 'slate', bg: '#5a738e', text: '#fcfaf5' },
  { id: 'sage', bg: '#648369', text: '#fcfaf5' },
  { id: 'mauve', bg: '#8c6070', text: '#fcfaf5' },
  { id: 'ochre', bg: '#a38047', text: '#fcfaf5' },
  { id: 'olive', bg: '#737953', text: '#fcfaf5' },
];

const HOURS = Array.from({ length: 16 }, (_, i) => i + 6); // 6 am -> 9 pm

const parseTimeToHour = (timeStr?: string | null): number | null => {
  if (!timeStr) return null;
  const s = String(timeStr).trim().toLowerCase();
  const ampm = s.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = parseInt(ampm[2], 10);
    if (ampm[3] === 'pm' && h < 12) h += 12;
    if (ampm[3] === 'am' && h === 12) h = 0;
    return h + m / 60;
  }
  const parts = s.split(':');
  if (parts.length >= 2) {
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!Number.isNaN(h) && !Number.isNaN(m)) return h + m / 60;
  }
  return null;
};

const formatHourLabel = (hour: number, isAr: boolean) => {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  const suffix = h >= 12 ? (isAr ? 'م' : 'pm') : (isAr ? 'ص' : 'am');
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  if (m === 0) return `${h12} ${suffix}`;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
};

export const CalendarPage: React.FC = () => {
  const { language, moodPreset, addNotification } = useAppContext();
  const isAr = language === 'ar';
  const isMood = moodPreset !== 'classic';
  const locale = isAr ? ar : enUS;

  const { data: tasks, refetch: refetchTasks } = useGetTasks();
  const { mutate: updateTask } = useUpdateTask();
  const { mutate: createTask, isPending: isCreatingTask } = useCreateTask();
  const {
    events: customEvents,
    createEvent,
    updateEvent,
    deleteEvent,
  } = useCalendarEvents();

  const [view, setView] = useState<CalendarView>('week');
  const [cursorDate, setCursorDate] = useState<Date>(new Date());

  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEventItem | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const [itemKind, setItemKind] = useState<'event' | 'task'>('event');
  const [formPriority, setFormPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [formStartHour, setFormStartHour] = useState('10');
  const [formDuration, setFormDuration] = useState('1');
  const [formColor, setFormColor] = useState(EVENT_COLORS[0].bg);
  const [formAllDay, setFormAllDay] = useState(false);

  const weekStart = startOfWeek(cursorDate, { weekStartsOn: 1 });
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const mergedEvents = useMemo<CalendarEventItem[]>(() => {
    const taskEvents: CalendarEventItem[] = (tasks || [])
      .filter((t) => t.due_date || t.daily_schedule)
      .map((t, idx) => {
        const rawDate = String(t.daily_schedule || t.due_date).split('T')[0];
        const parsed = parseTimeToHour(t.scheduled_time || t.start_time);
        const startHour = parsed !== null ? Math.max(6, Math.min(20.5, parsed)) : 9 + (idx % 5) * 1.5;
        return {
          id: `task_${t.id}`,
          title: t.title,
          date: rawDate,
          startHour,
          durationHours: Math.max(0.75, Math.min(3, (t.estimated_min || 60) / 60)),
          color: t.status === 'done' ? '#648369' : t.priority === 'high' ? '#8c6070' : '#5a738e',
          allDay: parsed === null && !t.scheduled_time,
          isTask: true,
        };
      });
    return [...customEvents, ...taskEvents];
  }, [customEvents, tasks]);

  const headerTitle = useMemo(() => {
    if (view === 'month') return format(cursorDate, 'MMMM yyyy', { locale });
    if (view === 'day') return format(cursorDate, isAr ? 'eeee، d MMMM' : 'EEEE, d MMM', { locale });
    return `${format(weekStart, 'd MMM', { locale })} – ${format(addDays(weekStart, 6), 'd MMM', { locale })}`;
  }, [view, cursorDate, weekStart, locale, isAr]);

  const handlePrev = () => {
    if (view === 'month') setCursorDate((d) => subMonths(d, 1));
    else if (view === 'day') setCursorDate((d) => addDays(d, -1));
    else setCursorDate((d) => subWeeks(d, 1));
  };

  const handleNext = () => {
    if (view === 'month') setCursorDate((d) => addMonths(d, 1));
    else if (view === 'day') setCursorDate((d) => addDays(d, 1));
    else setCursorDate((d) => addWeeks(d, 1));
  };

  const openCreateModal = (dateStr?: string, hour?: number, kind: 'event' | 'task' = 'event') => {
    setEditingEvent(null);
    setItemKind(kind);
    setFormPriority('medium');
    setFormTitle('');
    setFormDate(dateStr || format(cursorDate, 'yyyy-MM-dd'));
    setFormStartHour(String(hour ?? 10));
    setFormDuration('1');
    setFormColor(EVENT_COLORS[Math.floor(Math.random() * EVENT_COLORS.length)].bg);
    setFormAllDay(false);
    setShowModal(true);
  };

  const openEditModal = (ev: CalendarEventItem) => {
    if (ev.isTask) {
      addNotification(
        isAr ? 'يمكنك تعديل تفاصيل هذه المهمة من صفحة المهام أو سحبها ليوم آخر.' : 'Drag this task to reschedule, or edit details in Tasks.',
        'info',
      );
      return;
    }
    setEditingEvent(ev);
    setItemKind('event');
    setFormTitle(ev.title);
    setFormDate(ev.date);
    setFormStartHour(String(ev.startHour));
    setFormDuration(String(ev.durationHours));
    setFormColor(ev.color);
    setFormAllDay(Boolean(ev.allDay));
    setShowModal(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const startH = Math.max(6, Math.min(20.5, parseFloat(formStartHour) || 10));
    const durH = Math.max(0.5, Math.min(6, parseFloat(formDuration) || 1));

    if (!editingEvent && itemKind === 'task') {
      const hh = String(Math.floor(startH)).padStart(2, '0');
      const mm = String(Math.round((startH % 1) * 60)).padStart(2, '0');
      await createTask(
        {
          data: {
            title: formTitle.trim(),
            status: 'todo',
            priority: formPriority,
            due_date: formDate,
            daily_schedule: formDate,
            scheduled_time: formAllDay ? null : `${hh}:${mm}`,
            estimated_min: Math.round(durH * 60),
          },
        },
        {
          onSuccess: () => {
            refetchTasks();
            addNotification(isAr ? 'تمت إضافة المهمة في التقويم بنجاح' : 'Task added to calendar', 'success');
            setShowModal(false);
          },
          onError: () => {
            addNotification(isAr ? 'تعذر حفظ المهمة' : 'Could not save task', 'error');
          },
        },
      );
      return;
    }

    const payload = {
      title: formTitle.trim(),
      date: formDate,
      startHour: startH,
      durationHours: durH,
      color: formColor,
      allDay: formAllDay,
    };
    if (editingEvent) {
      await updateEvent(editingEvent.id, payload);
      addNotification(isAr ? 'تم تحديث الموعد' : 'Event updated', 'success');
    } else {
      await createEvent(payload);
      addNotification(isAr ? 'تم إضافة الموعد' : 'Event added', 'success');
    }
    setShowModal(false);
  };

  const handleDeleteEvent = async () => {
    if (!editingEvent) return;
    await deleteEvent(editingEvent.id);
    setShowModal(false);
    addNotification(isAr ? 'تم حذف الموعد' : 'Event deleted', 'info');
  };

  const handleDropOnCell = (targetDateStr: string, targetHour: number) => {
    if (!draggingId) return;
    if (draggingId.startsWith('task_')) {
      const taskId = draggingId.replace('task_', '');
      const hh = String(Math.floor(targetHour)).padStart(2, '0');
      const mm = '00';
      updateTask(
        {
          id: taskId,
          data: {
            daily_schedule: targetDateStr,
            due_date: targetDateStr,
            scheduled_time: `${hh}:${mm}`,
          },
        },
        {
          onSuccess: () => {
            refetchTasks();
            addNotification(isAr ? 'تم نقل المهمة في التقويم' : 'Task rescheduled', 'success');
          },
        },
      );
    } else {
      updateEvent(draggingId, { date: targetDateStr, startHour: targetHour, allDay: false });
    }
    setDraggingId(null);
  };

  const now = new Date();
  const currentHourDec = now.getHours() + now.getMinutes() / 60;
  const showNowLine = currentHourDec >= 6 && currentHourDec <= 22;
  const nowLineTop = (currentHourDec - 6) * 56;

  // Month cells
  const monthGridDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 1 });
    const list: Date[] = [];
    let d = start;
    while (d <= end) {
      list.push(d);
      d = addDays(d, 1);
    }
    return list;
  }, [cursorDate]);

  return (
    <div className="space-y-5 pb-12 animate-in fade-in duration-500">
      {/* Header Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className={`text-3xl sm:text-4xl tracking-tight text-text-primary ${isMood ? 'mood-serif font-medium' : 'font-display font-bold'}`}>
            {headerTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Stepper */}
          <div className="flex items-center bg-bg-card border border-border rounded-full p-1 gap-0.5">
            <button
              type="button"
              onClick={handlePrev}
              className="w-7 h-7 rounded-full flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-bg-secondary transition-colors cursor-pointer"
              aria-label="Previous"
            >
              {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setCursorDate(new Date())}
              className="px-3 py-1 rounded-full text-xs font-semibold text-text-primary hover:bg-bg-secondary transition-colors cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'اليوم' : 'Today'}
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="w-7 h-7 rounded-full flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-bg-secondary transition-colors cursor-pointer"
              aria-label="Next"
            >
              {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>

          {/* View Switcher */}
          <div className="flex items-center bg-bg-card border border-border rounded-full p-1">
            {([
              { id: 'month', en: 'Month', ar: 'شهر' },
              { id: 'week', en: 'Week', ar: 'أسبوع' },
              { id: 'day', en: 'Day', ar: 'يوم' },
              { id: 'plot', en: 'Plot', ar: 'قائمة' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  view === tab.id
                    ? isMood
                      ? 'bg-bg-secondary text-text-primary shadow-sm'
                      : 'bg-accent text-white'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {isAr ? tab.ar : tab.en}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openCreateModal(undefined, undefined, 'event')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent text-white text-xs font-semibold shadow-sm hover:opacity-92 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة' : 'Add'}</span>
          </button>
        </div>
      </header>

      {/* WEEK / DAY GRID VIEW */}
      {(view === 'week' || view === 'day') && (() => {
        const days = view === 'day' ? [cursorDate] : weekDays;
        return (
          <div className="glass-card overflow-hidden">
            <div className="overflow-x-auto no-scrollbar">
              <div className={view === 'day' ? 'min-w-[320px]' : 'min-w-[780px]'}>
                {/* Day Headers */}
                <div
                  className="grid border-b border-border"
                  style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))` }}
                >
                  <div className="p-3" />
                  {days.map((day) => {
                    const key = format(day, 'yyyy-MM-dd');
                    const todayFlag = isSameDay(day, now);
                    const dayDots = mergedEvents.filter((ev) => ev.date === key).slice(0, 5);
                    return (
                      <div key={key} className="p-3 text-center border-l border-border/50">
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-text-secondary">
                          {format(day, 'EEE', { locale })}
                        </p>
                        <div className="mt-1 flex items-center justify-center">
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold tabular-nums ${
                              todayFlag
                                ? 'bg-accent text-white'
                                : 'text-text-primary'
                            }`}
                          >
                            {format(day, 'd')}
                          </span>
                        </div>
                        <div className="flex items-center justify-center gap-1 mt-1.5 min-h-[8px]">
                          {dayDots.map((d) => (
                            <span
                              key={d.id}
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: d.color }}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* All-Day Row */}
                <div
                  className="grid border-b border-border min-h-[38px]"
                  style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))` }}
                >
                  <div className="px-2 py-2 text-[10px] text-text-secondary text-end font-medium">
                    {isAr ? 'طوال اليوم' : 'all-day'}
                  </div>
                  {days.map((day) => {
                    const key = format(day, 'yyyy-MM-dd');
                    const allDayEvents = mergedEvents.filter((e) => e.date === key && e.allDay);
                    return (
                      <div key={key} className="p-1 border-l border-border/50 space-y-1">
                        {allDayEvents.map((ev) => (
                          <div
                            key={ev.id}
                            draggable
                            onDragStart={() => setDraggingId(ev.id)}
                            onClick={() => openEditModal(ev)}
                            style={{ backgroundColor: ev.color }}
                            className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold text-white truncate cursor-pointer"
                          >
                            {ev.title}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>

                {/* Hourly Time Grid */}
                <div
                  className="grid relative"
                  style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))` }}
                >
                  {/* Time Axis */}
                  <div>
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        className="h-[56px] pr-2.5 pt-1 text-[10.5px] text-text-secondary text-end tabular-nums"
                      >
                        {formatHourLabel(h, isAr)}
                      </div>
                    ))}
                  </div>

                  {/* Day Columns */}
                  {days.map((day) => {
                    const key = format(day, 'yyyy-MM-dd');
                    const timedEvents = mergedEvents.filter((e) => e.date === key && !e.allDay);
                    const isToday = isSameDay(day, now);
                    return (
                      <div key={key} className="relative border-l border-border/50">
                        {HOURS.map((h) => (
                          <div
                            key={h}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => handleDropOnCell(key, h)}
                            onClick={() => openCreateModal(key, h, 'event')}
                            title={isAr ? 'اضغط لإضافة موعد أو مهمة' : 'Click to add an event or task'}
                            className="h-[56px] border-b border-border/40 hover:bg-accent/6 transition-colors cursor-pointer"
                          />
                        ))}

                        {/* Current Time Line */}
                        {isToday && showNowLine && (
                          <div
                            className="absolute left-0 right-0 z-20 flex items-center pointer-events-none"
                            style={{ top: `${nowLineTop}px` }}
                          >
                            <span className="w-2 h-2 rounded-full bg-accent -ml-1" />
                            <div className="h-[2px] flex-1 bg-accent/80" />
                          </div>
                        )}

                        {/* Events */}
                        {timedEvents.map((ev) => {
                          const top = (ev.startHour - 6) * 56;
                          const height = Math.max(30, ev.durationHours * 56 - 4);
                          return (
                            <div
                              key={ev.id}
                              draggable
                              onDragStart={() => setDraggingId(ev.id)}
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditModal(ev);
                              }}
                              style={{
                                top: `${top + 2}px`,
                                height: `${height}px`,
                                backgroundColor: ev.color,
                              }}
                              className="absolute left-1 right-1 z-10 rounded-xl px-2.5 py-1.5 text-white shadow-sm cursor-grab active:cursor-grabbing overflow-hidden hover:brightness-105 transition-all"
                            >
                              <p className="text-[11.5px] font-semibold leading-tight truncate">
                                {ev.title}
                              </p>
                              <p className="text-[10px] opacity-85 tabular-nums leading-tight mt-0.5">
                                {formatHourLabel(ev.startHour, isAr)} – {formatHourLabel(ev.startHour + ev.durationHours, isAr)}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MONTH VIEW */}
      {view === 'month' && (
        <div className="glass-card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-border text-center py-2.5">
            {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((d) => (
              <span key={d.toISOString()} className="text-[11px] font-bold uppercase text-text-secondary">
                {format(d, 'EEE', { locale })}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthGridDays.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const inMonth = isSameMonth(day, cursorDate);
              const isToday = isSameDay(day, now);
              const dayEvents = mergedEvents.filter((ev) => ev.date === key);
              return (
                <div
                  key={key}
                  onClick={() => openCreateModal(key, 10, 'event')}
                  className={`group min-h-[108px] p-2 border-b border-r border-border/40 transition-colors hover:bg-bg-secondary/35 cursor-pointer ${
                    !inMonth ? 'opacity-40' : ''
                  }`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums ${
                        isToday ? 'bg-accent text-white' : 'text-text-primary'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                    <button
                      type="button"
                      aria-label={isAr ? 'إضافة موعد أو مهمة' : 'Add event or task'}
                      onClick={(e) => {
                        e.stopPropagation();
                        openCreateModal(key, 10, 'event');
                      }}
                      className="w-6 h-6 rounded-full flex items-center justify-center opacity-50 sm:opacity-0 sm:group-hover:opacity-100 text-text-secondary hover:text-white hover:bg-accent transition-all cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <div
                        key={ev.id}
                        onClick={() => openEditModal(ev)}
                        style={{ backgroundColor: ev.color }}
                        className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-white truncate cursor-pointer"
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="text-[10px] text-text-secondary tabular-nums">
                        +{dayEvents.length - 3} {isAr ? 'المزيد' : 'more'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PLOT / AGENDA VIEW */}
      {view === 'plot' && (
        <div className="glass-card p-6 space-y-4">
          {weekDays.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const dayEvents = mergedEvents
              .filter((ev) => ev.date === key)
              .sort((a, b) => a.startHour - b.startHour);
            return (
              <div key={key} className="flex flex-col sm:flex-row sm:items-start gap-3 pb-4 border-b border-border/40 last:border-b-0 last:pb-0">
                <div className="w-28 shrink-0">
                  <p className="text-xs font-bold uppercase text-text-secondary">
                    {format(day, 'EEE', { locale })}
                  </p>
                  <p className={`text-lg font-semibold tabular-nums ${isMood ? 'mood-serif' : ''}`}>
                    {format(day, 'd MMM', { locale })}
                  </p>
                </div>
                <div className="flex-1 space-y-2">
                  {dayEvents.length === 0 ? (
                    <p className="text-xs text-text-secondary/70 italic py-1">
                      {isAr ? 'لا توجد أحداث مجدولة' : 'Open day — nothing scheduled'}
                    </p>
                  ) : (
                    dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={() => openEditModal(ev)}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-bg-secondary/50 hover:bg-bg-secondary transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: ev.color }} />
                          <span className="text-sm font-semibold text-text-primary truncate">{ev.title}</span>
                        </div>
                        <span className="text-xs text-text-secondary tabular-nums whitespace-nowrap flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {ev.allDay
                            ? isAr ? 'طوال اليوم' : 'All day'
                            : `${formatHourLabel(ev.startHour, isAr)}`}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Event Modal */}
      <AnimatePresence>
        {showModal && (
          <div
            className="fixed inset-0 z-[100] bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowModal(false)}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveEvent}
              className="w-full max-w-md bg-bg-card border border-border rounded-[24px] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className={`text-xl flex items-center gap-2 ${isMood ? 'mood-serif font-medium' : 'font-display font-bold'}`}>
                  <CalendarIcon className="w-4 h-4 text-accent" />
                  {editingEvent
                    ? isAr ? 'تعديل الموعد' : 'Edit event'
                    : itemKind === 'task'
                      ? isAr ? 'مهمة جديدة' : 'New task'
                      : isAr ? 'موعد جديد' : 'New event'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1.5 rounded-full hover:bg-bg-secondary cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!editingEvent && (
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-bg-secondary border border-border">
                  <button
                    type="button"
                    onClick={() => setItemKind('event')}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      itemKind === 'event' ? 'bg-bg-card text-text-primary shadow-sm' : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {isAr ? 'موعد' : 'Event'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemKind('task')}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      itemKind === 'task' ? 'bg-bg-card text-text-primary shadow-sm' : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {isAr ? 'مهمة' : 'Task'}
                  </button>
                </div>
              )}

              <input
                type="text"
                required
                autoFocus
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={
                  itemKind === 'task'
                    ? isAr ? 'اسم المهمة...' : 'Task title...'
                    : isAr ? 'عنوان الموعد...' : 'Event title...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-bg-secondary border border-border text-sm text-text-primary outline-none focus:border-accent"
              />

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-text-secondary">
                    {isAr ? 'التاريخ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-bg-secondary border border-border text-xs text-text-primary outline-none"
                  />
                </div>
                <div className="space-y-1 flex flex-col justify-end">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-text-primary cursor-pointer py-2">
                    <input
                      type="checkbox"
                      checked={formAllDay}
                      onChange={(e) => setFormAllDay(e.target.checked)}
                      className="accent-accent"
                    />
                    <span>{isAr ? 'طوال اليوم' : 'All day'}</span>
                  </label>
                </div>
              </div>

              {!formAllDay && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-text-secondary">
                      {isAr ? 'وقت البدء' : 'Start hour'}
                    </label>
                    <select
                      value={formStartHour}
                      onChange={(e) => setFormStartHour(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-bg-secondary border border-border text-xs text-text-primary outline-none"
                    >
                      {HOURS.map((h) => (
                        <option key={h} value={h}>
                          {formatHourLabel(h, isAr)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-text-secondary">
                      {isAr ? 'المدة (ساعات)' : 'Duration (hours)'}
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      max="6"
                      step="0.5"
                      value={formDuration}
                      onChange={(e) => setFormDuration(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-bg-secondary border border-border text-xs text-text-primary outline-none tabular-nums"
                    />
                  </div>
                </div>
              )}

              {!editingEvent && itemKind === 'task' ? (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-text-secondary">
                    {isAr ? 'الأولوية' : 'Priority'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { id: 'low', en: 'Low', ar: 'منخفضة' },
                      { id: 'medium', en: 'Medium', ar: 'متوسطة' },
                      { id: 'high', en: 'High', ar: 'عالية' },
                    ] as const).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setFormPriority(p.id)}
                        className={`py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          formPriority === p.id
                            ? 'bg-accent text-white border-accent'
                            : 'bg-bg-secondary border-border text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {isAr ? p.ar : p.en}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-text-secondary">
                    {isAr ? 'اللون' : 'Color'}
                  </label>
                  <div className="flex items-center gap-2">
                    {EVENT_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setFormColor(c.bg)}
                        style={{ backgroundColor: c.bg }}
                        className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                          formColor === c.bg ? 'scale-115 ring-2 ring-offset-2 ring-accent' : 'opacity-80 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2">
                {editingEvent ? (
                  <button
                    type="button"
                    onClick={handleDeleteEvent}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold text-red-500 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {isAr ? 'حذف' : 'Delete'}
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={isCreatingTask}
                  className="px-5 py-2.5 rounded-full bg-accent text-white text-xs font-semibold shadow-sm hover:opacity-92 disabled:opacity-60 cursor-pointer"
                >
                  {isAr ? 'حفظ' : itemKind === 'task' ? 'Save task' : 'Save event'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CalendarPage;
