import React from "react";
import { format, addDays, isSameDay } from "date-fns";
import { ChevronRight, Zap, Calendar, Plus } from "lucide-react";
import { useLocation } from "wouter";

interface TaskHeaderProps {
  t: (key: string) => string;
  language: string;
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  isFocusMode: boolean;
  setIsFocusMode: (val: boolean) => void;
  view: "kanban" | "calendar";
  setView: (v: "kanban" | "calendar") => void;
  onNewTask: () => void;
}

const getFormattedDate = (date: Date, lang: string) => {
  if (lang === "ar") {
    try {
      const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" };
      return new Intl.DateTimeFormat("ar-EG", options).format(date);
    } catch (e) {
      console.error("Intl formatting support missing", e);
    }
  }
  return format(date, "dd MMMM");
};

const getFormattedDayName = (date: Date, lang: string) => {
  if (lang === "ar") {
    try {
      const options: Intl.DateTimeFormatOptions = { weekday: "long" };
      return new Intl.DateTimeFormat("ar-EG", options).format(date);
    } catch (e) {
      console.error("Intl formatting support missing", e);
    }
  }
  return format(date, "EEEE");
};

export const TaskHeader: React.FC<TaskHeaderProps> = ({
  t,
  language,
  selectedDate,
  setSelectedDate,
  isFocusMode,
  setIsFocusMode,
  view,
  setView,
  onNewTask,
}) => {
  const [, setLocation] = useLocation();
  return (
    <header id="task-header" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6 pb-2">
      <div className="flex items-center gap-6 flex-1">
        <div className="hidden md:block">
          <h1 className="text-3xl font-display font-bold text-text-primary tracking-tight">
            {t("tasks")}
          </h1>
          <p className="text-text-secondary text-xs font-bold uppercase tracking-widest opacity-60">
            Flow Console
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-3 md:gap-8 flex-1 lg:max-w-xl">
          <div className="flex items-center gap-6">
            <button
              onClick={() => setSelectedDate(addDays(selectedDate, -1))}
              className="p-3 bg-bg-secondary border border-border text-text-secondary hover:text-accent hover:border-accent rounded-2xl transition-all shadow-sm active:scale-90 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5 rotate-180" />
            </button>

            <div className="flex flex-col items-center min-w-[140px] relative cursor-pointer group">
              <input
                type="date"
                value={format(selectedDate, "yyyy-MM-dd")}
                onChange={(e) => {
                  if (e.target.value) {
                    const parts = e.target.value.split("-");
                    const picked = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                    setSelectedDate(picked);
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-20"
              />
              <h3 className="text-xl font-bold text-text-primary group-hover:text-accent transition-colors">
                {isSameDay(selectedDate, new Date())
                  ? (language === "ar" ? "اليوم" : t("today"))
                  : getFormattedDate(selectedDate, language)}
              </h3>
              <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-accent opacity-80 mt-1 group-hover:underline">
                {getFormattedDayName(selectedDate, language)} 📅
              </span>
            </div>

            <button
              onClick={() => setSelectedDate(addDays(selectedDate, 1))}
              className="p-3 bg-bg-secondary border border-border text-text-secondary hover:text-accent hover:border-accent rounded-2xl transition-all shadow-sm active:scale-90 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {!isSameDay(selectedDate, new Date()) && (
            <button
              onClick={() => {
                setSelectedDate(new Date());
              }}
              className="text-xs font-bold text-accent bg-accent/10 border border-accent/20 px-3 py-1.5 rounded-xl hover:bg-accent/20 transition-all shrink-0 cursor-pointer"
            >
              {language === "ar" ? "العودة لليوم ↩" : "Back to Today"}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => {
            setIsFocusMode(!isFocusMode);
            setLocation('/pomodoro');
          }}
          className="px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border bg-accent/10 border-accent/30 text-accent hover:bg-accent hover:text-white cursor-pointer"
        >
          <Zap className="w-4 h-4 fill-current" />
          {language === "ar" ? "وضع التركيز" : "Focus Mode"}
        </button>

        <button
          type="button"
          onClick={() => setLocation('/calendar')}
          className="px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border bg-bg-secondary border-border text-text-secondary hover:text-text-primary hover:border-accent/40 cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5" />
          {language === "ar" ? "التقويم" : "Calendar"}
        </button>

        <button
          type="button"
          onClick={onNewTask}
          className="bg-accent text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-sm hover:opacity-90 active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {language === "ar" ? "مهمة جديدة" : "New Task"}
        </button>
      </div>
    </header>
  );
};
