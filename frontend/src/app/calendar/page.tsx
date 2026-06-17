'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';
import { 
  Calendar as CalendarIcon, Clock, BookOpen, 
  GraduationCap, ChevronLeft, ChevronRight, BellRing,
  BookmarkCheck, HelpCircle
} from 'lucide-react';

interface CalendarEvent {
  type: string;
  title: string;
  date: string;
  courseId: string;
  activityId?: string;
  link?: string;
}

const typeConfig: Record<string, { label: string; bgClass: string; textClass: string; variant: 'warning' | 'info' | 'accent' | 'success' | 'primary' | 'error'; icon: React.ElementType }> = {
  assignment_due: { label: 'Tarea', bgClass: 'bg-warning-500/10 border-l-[3px] border-l-warning-500', textClass: 'text-warning-600 dark:text-warning-400', variant: 'warning', icon: BookOpen },
  quiz_opens: { label: 'Quiz Abre', bgClass: 'bg-info-500/10 border-l-[3px] border-l-info-500', textClass: 'text-info-600 dark:text-info-400', variant: 'info', icon: GraduationCap },
  quiz_closes: { label: 'Quiz Cierra', bgClass: 'bg-error-500/10 border-l-[3px] border-l-error-500', textClass: 'text-error-600 dark:text-error-400', variant: 'error', icon: GraduationCap },
  course_start: { label: 'Inicio de Curso', bgClass: 'bg-success-500/10 border-l-[3px] border-l-success-500', textClass: 'text-success-600 dark:text-success-400', variant: 'success', icon: CalendarIcon },
  course_end: { label: 'Fin de Curso', bgClass: 'bg-accent-500/10 border-l-[3px] border-l-accent-500', textClass: 'text-accent-600 dark:text-accent-400', variant: 'accent', icon: CalendarIcon },
};

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default function CalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(new Date());

  useEffect(() => {
    api.get<CalendarEvent[]>('/calendar')
      .then(setEvents)
      .catch((e) => {
        setError(e instanceof ApiError ? e.message : 'Error al cargar el calendario');
      })
      .finally(() => setLoading(false));
  }, []);

  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();

  // Days in month
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndexRaw = new Date(year, month, 1).getDay();
  const firstDayIndex = firstDayIndexRaw === 0 ? 6 : firstDayIndexRaw - 1;

  // Generate grid days
  const gridDays: { date: Date; isCurrentMonth: boolean }[] = [];
  
  // Previous month padding days
  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    gridDays.push({
      date: new Date(year, month - 1, prevMonthDays - i),
      isCurrentMonth: false,
    });
  }

  // Current month days
  for (let i = 1; i <= daysInMonth; i++) {
    gridDays.push({
      date: new Date(year, month, i),
      isCurrentMonth: true,
    });
  }

  // Next month padding days
  const totalCells = 42; 
  const nextPadding = totalCells - gridDays.length;
  for (let i = 1; i <= nextPadding; i++) {
    gridDays.push({
      date: new Date(year, month + 1, i),
      isCurrentMonth: false,
    });
  }

  const prevMonth = () => {
    setCurrentMonthDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentMonthDate(new Date(year, month + 1, 1));
  };

  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  // Find events for selected day
  const selectedDayEvents = events.filter((e) => isSameDay(new Date(e.date), selectedDate));

  // Find events for a specific day in the grid
  const getDayEvents = (d: Date) =>
    events.filter((e) => isSameDay(new Date(e.date), d));

  const monthName = currentMonthDate.toLocaleString('es-ES', { month: 'long', year: 'numeric' });

  return (
    <AppShell>
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center flex-wrap gap-4 animate-fade-in-up">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-text-primary">Calendario Académico</h1>
            <p className="text-text-muted text-sm mt-1 font-medium">Monitorea tus entregas, exámenes e hitos importantes</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setSelectedDate(new Date())} className="rounded-xl font-bold text-xs shadow-sm">
              Hoy
            </Button>
          </div>
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-3 animate-fade-in">
            <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
            <p className="text-text-muted text-sm font-semibold">Cargando eventos de calendario...</p>
          </div>
        )}

        {error && (
          <Card className="border-error-500/20 bg-error-500/5 shadow-sm animate-fade-in">
            <CardContent className="py-8 text-center text-error font-semibold">{error}</CardContent>
          </Card>
        )}

        {!loading && !error && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
            {/* Calendar Grid Container (3 cols) */}
            <Card className="lg:col-span-3 border-border/80 shadow-sm animate-fade-in-up overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-border/60 bg-bg-subtle/20 p-5">
                <CardTitle className="capitalize font-black text-xl text-text-primary" suppressHydrationWarning>{monthName}</CardTitle>
                <div className="flex items-center gap-1 bg-bg-base border border-border/70 rounded-xl p-0.5 shadow-sm">
                  <Button variant="ghost" size="sm" onClick={prevMonth} className="h-8 w-8 p-0 rounded-lg">
                    <ChevronLeft size={16} />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={nextMonth} className="h-8 w-8 p-0 rounded-lg">
                    <ChevronRight size={16} />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:p-5">
                {/* Weekdays Labels */}
                <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
                  {WEEKDAYS.map((day) => (
                    <div key={day} className="py-1">{day}</div>
                  ))}
                </div>

                {/* Calendar Days Cells */}
                <div className="grid grid-cols-7 gap-1.5 bg-border/30 rounded-2xl overflow-hidden border border-border/75">
                  {gridDays.map((cell, idx) => {
                    const dayEvents = getDayEvents(cell.date);
                    const isSelected = isSameDay(cell.date, selectedDate);
                    const isToday = isSameDay(cell.date, new Date());
                    
                    return (
                      <button
                        key={idx}
                        onClick={() => setSelectedDate(cell.date)}
                        className={`min-h-[85px] sm:min-h-[110px] p-2 flex flex-col items-start justify-between text-left transition-all border border-border/35 hover:bg-bg-subtle/50 group relative focus:outline-none ${
                          cell.isCurrentMonth ? 'bg-bg-base' : 'bg-bg-subtle/60 opacity-30'
                        } ${isSelected ? 'ring-2 ring-primary-500/80 bg-primary-500/[0.03] z-10' : ''}`}
                      >
                        <span
                          className={`text-xs font-black w-6.5 h-6.5 flex items-center justify-center rounded-lg transition-all ${
                            isToday
                              ? 'bg-gradient-to-tr from-primary-600 to-indigo-600 text-white shadow-md shadow-primary-500/10'
                              : 'text-text-primary group-hover:text-primary-600'
                          }`}
                        >
                          {cell.date.getDate()}
                        </span>

                        {/* Events list in cell */}
                        <div className="w-full mt-2 space-y-1 overflow-hidden">
                          {dayEvents.slice(0, 2).map((e, eIdx) => {
                            const cfg = typeConfig[e.type] || typeConfig.assignment_due;
                            return (
                              <div
                                key={eIdx}
                                className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold truncate w-full border border-transparent ${cfg.bgClass} ${cfg.textClass}`}
                                title={e.title}
                              >
                                {e.title}
                              </div>
                            );
                          })}
                          {dayEvents.length > 2 && (
                            <div className="text-[9px] text-text-muted font-extrabold pl-1.5">
                              + {dayEvents.length - 2} más
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Selected Day sidebar (1 col) */}
            <div className="space-y-4 animate-fade-in-up">
              <Card className="border-border/80 shadow-sm overflow-hidden">
                <CardHeader className="pb-3 border-b border-border/60 bg-bg-subtle/20 p-4">
                  <CardTitle className="text-sm font-black flex items-center gap-2 text-text-primary">
                    <CalendarIcon size={16} className="text-primary-500" />
                    <span className="capitalize" suppressHydrationWarning>
                      {selectedDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' })}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {selectedDayEvents.length === 0 ? (
                    <div className="py-12 text-center text-text-muted space-y-2">
                      <div className="text-3xl">📅</div>
                      <p className="text-xs font-bold">Sin eventos pendientes.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedDayEvents.map((event, idx) => {
                        const cfg = typeConfig[event.type] || typeConfig.assignment_due;
                        const date = new Date(event.date);
                        const CfgIcon = cfg.icon;
                        
                        return (
                          <div key={idx} className={`p-4 bg-gradient-to-br from-bg-base to-bg-subtle border border-border rounded-2xl space-y-3 transition-all hover:border-primary-400/50 shadow-sm relative overflow-hidden group`}>
                            <div className="flex items-center justify-between gap-2">
                              <Badge variant={cfg.variant} className="text-[9px] font-extrabold uppercase tracking-wider border-none px-2 py-0.5">{cfg.label}</Badge>
                              <span className="text-[10px] text-text-muted flex items-center gap-1 font-bold font-mono" suppressHydrationWarning>
                                <Clock size={11} />
                                {date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <h4 className="text-xs font-black text-text-primary leading-snug group-hover:text-primary-600 transition-colors">
                              {event.title}
                            </h4>
                            <div className="flex items-center gap-1.5 text-[10px] text-text-secondary pt-2 border-t border-border/50 font-bold uppercase tracking-wider">
                              <CfgIcon size={12} className="text-text-muted" />
                              <span className="truncate">Acceso al Curso</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}