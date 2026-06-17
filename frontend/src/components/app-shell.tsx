'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { useTheme } from '@/lib/theme-context';
import { cn } from '@/lib/utils';
import { useState, useEffect } from 'react';
import { hasAnyPermission } from '@/lib/auth';
import { api, ApiError } from '@/lib/api';
import { 
  LayoutDashboard, BookOpen, Calendar, Bell, Moon, Sun, LogOut, 
  ChevronDown, Menu, X, ChevronRight, GraduationCap, CheckCircle,
  MessageSquare, FileText, ClipboardList, BookOpenCheck, ArrowLeft,
  Users, HelpCircle, Activity
} from 'lucide-react';

interface ActivityItem {
  id: string;
  title: string;
  type: string;
}

interface CourseSection {
  id: string;
  title: string;
  position: number;
  activities: ActivityItem[];
}

interface CourseDetail {
  id: string;
  fullName: string;
  shortName: string;
  sections: CourseSection[];
}

interface AppShellProps { children: React.ReactNode; }

export function AppShell({ children }: AppShellProps) {
  const { state, logout, refreshMe } = useAuth();
  const { theme, toggle: toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Collapsible drawers state
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  // Dynamic Course Index state
  const [courseId, setCourseId] = useState<string | null>(null);
  const [courseData, setCourseData] = useState<CourseDetail | null>(null);
  const [courseLoading, setCourseLoading] = useState(false);
  const [timelineEvents, setTimelineEvents] = useState<any[]>([]);

  useEffect(() => {
    setMounted(true);
    // Load sidebar preferences
    const storedLeft = localStorage.getItem('moodle_left_open');
    const storedRight = localStorage.getItem('moodle_right_open');
    if (storedLeft !== null) setLeftOpen(storedLeft === 'true');
    if (storedRight !== null) setRightOpen(storedRight === 'true');
  }, []);

  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem('moodle_left_open', String(leftOpen));
  }, [leftOpen, mounted]);

  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem('moodle_right_open', String(rightOpen));
  }, [rightOpen, mounted]);

  // Extract courseId from URL
  useEffect(() => {
    if (!pathname) return;
    const match = pathname.match(/^\/courses\/([a-zA-Z0-9\-]+)/);
    // Make sure we are not matching '/courses' itself
    if (match && match[1] !== 'page' && match[1] !== 'new') {
      setCourseId(match[1]);
    } else {
      setCourseId(null);
      setCourseData(null);
    }
  }, [pathname]);

  // Fetch course sections for Left Sidebar Index
  useEffect(() => {
    if (!courseId) return;
    setCourseLoading(true);
    api.get<CourseDetail>(`/courses/${courseId}`)
      .then((data) => {
        setCourseData(data);
      })
      .catch(() => {})
      .finally(() => setCourseLoading(false));
  }, [courseId]);

  useEffect(() => {
    if (!mounted || !state) return;
    refreshMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.user?.id, mounted]);

  useEffect(() => {
    if (!mounted || !state) return;
    const fetchUnread = () => {
      api.get<number>('/notifications/unread-count')
        .then(setUnreadCount)
        .catch((e) => { if (e instanceof ApiError && e.status === 401) router.replace('/login'); });
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 30_000);
    return () => clearInterval(interval);
  }, [state?.user?.id, router, mounted]);

  useEffect(() => {
    if (!mounted || !state) return;
    const fetchEvents = () => {
      const from = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().split('T')[0];
      const to = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().split('T')[0];
      api.get<any[]>(`/calendar?from=${from}&to=${to}`)
        .then(setTimelineEvents)
        .catch(() => {});
    };
    fetchEvents();
    const interval = setInterval(fetchEvents, 60_000);
    return () => clearInterval(interval);
  }, [state?.user?.id, mounted]);

  useEffect(() => {
    if (mounted && !state) {
      router.replace('/login');
    }
  }, [state, mounted, router]);

  if (!mounted || !state || !state.user) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-bg-subtle">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-accent-500 border-r-transparent rounded-full animate-spin" />
          <p className="text-text-muted text-sm font-medium">Cargando...</p>
        </div>
      </main>
    );
  }

  const user = state.user;
  const org = user.organizations[0];
  const isAdmin = hasAnyPermission(['user.create', 'org.manage', 'user.manage_roles']);
  const isActive = (href: string) => pathname === href || pathname?.startsWith(href + '/');

  const navItems = [
    { href: '/dashboard', label: 'Panel', icon: LayoutDashboard },
    { href: '/courses', label: 'Cursos', icon: BookOpen },
    { href: '/calendar', label: 'Calendario', icon: Calendar },
  ];

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'ASSIGNMENT': return <FileText size={14} className="text-accent-500" />;
      case 'QUIZ': return <BookOpenCheck size={14} className="text-info-500" />;
      case 'LESSON': return <ClipboardList size={14} className="text-success-500" />;
      case 'FORUM': return <MessageSquare size={14} className="text-primary-500" />;
      default: return <GraduationCap size={14} className="text-text-muted" />;
    }
  };

  const getActivityUrl = (activityId: string, type: string) => {
    if (!courseId) return '';
    switch (type) {
      case 'ASSIGNMENT': return `/courses/${courseId}/assignments/${activityId}`;
      case 'QUIZ': return `/courses/${courseId}/quizzes/${activityId}`;
      case 'LESSON': return `/courses/${courseId}/lessons/${activityId}`;
      case 'FORUM': return `/courses/${courseId}/forums/${activityId}`;
      default: return `/courses/${courseId}`;
    }
  };

  return (
    <div className="min-h-screen bg-bg-subtle flex flex-col text-text-primary">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 h-16 glass-header backdrop-blur-md border-b border-border shadow-md flex items-center justify-between px-4 sm:px-6 transition-colors duration-200">
        <div className="flex items-center gap-3">
          {/* Sidebar Toggle Button */}
          <button 
            onClick={() => setLeftOpen(!leftOpen)} 
            className="p-2 rounded-xl text-text-secondary hover:text-text-primary hover:bg-bg-muted transition-all focus:outline-none"
            aria-label="Toggle Navigation Sidebar"
          >
            <Menu size={20} />
          </button>

          {/* Logo */}
          <Link href="/dashboard" className="flex items-center gap-2.5 mr-4 flex-shrink-0 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-accent-500 to-indigo-600 flex items-center justify-center text-white font-extrabold text-sm shadow-md group-hover:scale-105 transition-all">
              M
            </div>
            <span className="font-sans font-black text-text-primary text-lg hidden sm:inline tracking-tight">
              Moodle <span className="premium-gradient-text">OpenSource</span>
            </span>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link key={item.href} href={item.href}
                  className={cn(
                    'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200',
                    active 
                      ? 'active-nav-link' 
                      : 'text-text-secondary hover:text-text-primary hover:bg-bg-muted'
                  )}>
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User profile / theme / notify */}
        <div className="flex items-center gap-2">
          {/* Notifications */}
          <Link href="/notifications" className="relative p-2 rounded-xl text-text-secondary hover:text-text-primary hover:bg-bg-muted transition-all" aria-label="Notificaciones">
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-[16px] rounded-full bg-accent-500 text-white text-[9px] font-black flex items-center justify-center px-1">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>

          {/* Theme toggle */}
          <button onClick={toggleTheme} className="p-2 rounded-xl text-text-secondary hover:text-text-primary hover:bg-bg-muted transition-all" title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'} aria-label="Cambiar tema">
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* Block Drawer Toggle Button */}
          <button 
            onClick={() => setRightOpen(!rightOpen)} 
            className="p-2 rounded-xl text-text-secondary hover:text-text-primary hover:bg-bg-muted transition-all focus:outline-none"
            title="Toggle Block Drawer"
          >
            <Activity size={18} />
          </button>

          {/* User dropdown */}
          <div className="relative ml-1">
            <button onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-xl hover:bg-bg-muted transition-all border border-transparent hover:border-border">
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-accent-500 to-indigo-600 text-white flex items-center justify-center text-xs font-black shadow-sm">
                {user.firstName?.[0]}{user.lastName?.[0]}
              </div>
              <div className="hidden lg:block text-left leading-none">
                <p className="text-xs font-bold text-text-primary">{user.firstName}</p>
                <p className="text-[9px] text-text-muted font-bold mt-0.5 uppercase tracking-wider">{org?.role}</p>
              </div>
              <ChevronDown size={12} className={cn('text-text-muted hidden lg:block transition-transform duration-200', menuOpen && 'rotate-180')} />
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 mt-2 w-64 bg-bg-base rounded-2xl shadow-xl border border-border py-2 z-20 animate-fade-in">
                  <div className="px-4 py-3 border-b border-border">
                    <p className="text-sm font-bold text-text-primary">{user.firstName} {user.lastName}</p>
                    <p className="text-xs text-text-muted font-medium mt-0.5">{user.email}</p>
                    <span className="inline-block mt-2 px-2 py-0.5 badge-accent rounded-lg text-[9px] font-black uppercase tracking-widest">{org?.role} · {org?.name}</span>
                  </div>
                  <Link href="/dashboard" className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-text-secondary hover:bg-bg-muted"><LayoutDashboard size={14} /> Mi Panel</Link>
                  {isAdmin && (
                    <>
                      <div className="px-4 pt-2.5 pb-1"><p className="text-[9px] font-black text-text-muted uppercase tracking-wider">Administración</p></div>
                      <Link href="/admin/users" className="flex items-center gap-2.5 px-4 py-2 text-xs text-text-secondary hover:bg-bg-muted">Usuarios</Link>
                      <Link href="/admin/roles" className="flex items-center gap-2.5 px-4 py-2 text-xs text-text-secondary hover:bg-bg-muted">Roles y permisos</Link>
                      <Link href="/admin/organizations" className="flex items-center gap-2.5 px-4 py-2 text-xs text-text-secondary hover:bg-bg-muted">Organizaciones</Link>
                    </>
                  )}
                  <div className="border-t border-border mt-2 pt-2">
                    <button onClick={async () => { await logout(); router.push('/login'); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-red-500 hover:bg-red-500/5">
                      <LogOut size={14} /> Cerrar sesión
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Layout Body */}
      <div className="flex-1 flex relative overflow-hidden">
        
        {/* LEFT SIDEBAR (General / Course Index) */}
        <aside className={cn(
          "fixed top-16 bottom-0 left-0 z-30 w-64 bg-bg-base border-r border-border/80 flex flex-col transition-transform duration-300 shadow-md lg:shadow-none",
          leftOpen ? "translate-x-0" : "-translate-x-full"
        )}>
          {/* Sidebar Navigation */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5 scrollbar-thin">
            {courseId && courseData ? (
              // COURSE INDEX MODE
              <div className="space-y-4">
                <div className="pb-2 border-b border-border">
                  <Link href="/courses" className="inline-flex items-center gap-1 text-[10px] font-bold text-accent-500 hover:underline">
                    <ArrowLeft size={10} /> Volver a cursos
                  </Link>
                  <h3 className="text-xs font-black text-text-primary uppercase tracking-wider mt-1 truncate" title={courseData.fullName}>
                    {courseData.shortName}
                  </h3>
                </div>

                <div className="space-y-3">
                  {courseData.sections.map((section) => (
                    <div key={section.id} className="space-y-1">
                      <p className="text-[10px] font-black text-text-secondary uppercase tracking-widest px-2">
                        {section.title}
                      </p>
                      {section.activities.length === 0 ? (
                        <p className="text-[9px] text-text-muted italic px-2">Sin actividades</p>
                      ) : (
                        <div className="space-y-0.5">
                          {section.activities.map((act) => (
                            <Link 
                              key={act.id} 
                              href={getActivityUrl(act.id, act.type)}
                              className={cn(
                                "flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all hover:bg-bg-muted",
                                pathname?.includes(act.id) 
                                  ? "active-nav-link font-bold border-l-2 border-accent-500" 
                                  : "text-text-secondary"
                              )}
                            >
                              {getActivityIcon(act.type)}
                              <span className="truncate">{act.title}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              // GLOBAL NAVIGATION MODE
              <div className="space-y-4">
                <div>
                  <p className="text-[9px] font-black text-text-muted uppercase tracking-widest px-3">
                    Navegación
                  </p>
                </div>
                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                      <Link 
                        key={item.href} 
                        href={item.href}
                        className={cn(
                          "flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-all",
                          active 
                            ? "active-nav-link shadow-sm" 
                            : "text-text-secondary hover:text-text-primary hover:bg-bg-muted"
                        )}
                      >
                        <Icon size={14} className={active ? 'text-accent-500' : 'text-text-muted'} />
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT BLOCK DRAWER (Calendar/Timeline) */}
        <aside className={cn(
          "fixed top-16 bottom-0 right-0 z-30 w-72 bg-bg-base border-l border-border flex flex-col transition-transform duration-300 shadow-md lg:shadow-none",
          rightOpen ? "translate-x-0" : "translate-x-full"
        )}>
          <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin">
            {/* Header block drawer */}
            <div className="pb-3 border-b border-border flex items-center justify-between">
              <h4 className="text-xs font-black text-text-primary uppercase tracking-widest">
                Bloques de Actividad
              </h4>
              <button 
                onClick={() => setRightOpen(false)} 
                className="lg:hidden p-1 rounded hover:bg-bg-muted"
              >
                <X size={14} />
              </button>
            </div>

            {/* Block 1: Mini Calendar */}
            <div className="space-y-2.5">
              <h5 className="text-[10px] font-black text-text-muted uppercase tracking-widest flex items-center gap-1.5">
                <Calendar size={12} className="text-accent-500" /> Mi Calendario
              </h5>
              <div className="p-3 bg-bg-muted rounded-2xl border border-border text-center">
                <div className="flex justify-between items-center text-[10px] font-bold mb-2">
                  <span className="text-text-primary">Junio 2026</span>
                  <Link href="/calendar" className="text-accent-500 hover:underline cursor-pointer">
                    Ver completo
                  </Link>
                </div>
                {/* Simulated grid */}
                <div className="grid grid-cols-7 gap-1 text-[9px] font-bold text-text-secondary">
                  {['L','M','M','J','V','S','D'].map((d, idx) => <span key={idx} className="text-text-muted font-black">{d}</span>)}
                  {Array.from({ length: 30 }, (_, i) => {
                    const day = i + 1;
                    const isToday = day === 16;
                    const hasEvent = timelineEvents.some((e) => {
                      const d = new Date(e.date);
                      return d.getFullYear() === 2026 && d.getMonth() === 5 && d.getDate() === day;
                    });
                    return (
                      <Link 
                        key={day} 
                        href="/calendar"
                        className={cn(
                          "w-5 h-5 flex items-center justify-center rounded-md cursor-pointer",
                          isToday && "bg-accent-500 text-white font-black",
                          hasEvent && !isToday && "border border-primary-500 text-primary-400 font-bold",
                          !isToday && !hasEvent && "hover:bg-bg-muted"
                        )}
                        suppressHydrationWarning
                      >
                        {day}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Block 2: Timeline Widget */}
            <div className="space-y-2.5">
              <h5 className="text-[10px] font-black text-text-muted uppercase tracking-widest flex items-center gap-1.5">
                <Activity size={12} className="text-primary-500" /> Línea de Tiempo
              </h5>
              <div className="space-y-2">
                {timelineEvents.length === 0 ? (
                  <div className="p-4 bg-bg-muted rounded-2xl border border-border text-center text-[10px] text-text-secondary font-bold">
                    Sin eventos pendientes
                  </div>
                ) : (
                  timelineEvents.slice(0, 3).map((event, idx) => {
                    const date = new Date(event.date);
                    const isAssignment = event.type === 'assignment_due';
                    const isQuiz = event.type.startsWith('quiz_');
                    const label = isAssignment 
                      ? 'Tarea pendiente' 
                      : isQuiz 
                        ? 'Cuestionario' 
                        : 'Evento';
                    const badgeClass = isAssignment 
                      ? 'text-accent-500' 
                      : isQuiz 
                        ? 'text-info-500' 
                        : 'text-success-500';
                    return (
                      <Link
                        key={idx}
                        href="/calendar"
                        className="block p-3 bg-bg-muted rounded-2xl border border-border space-y-1 hover:border-primary-400/50 transition-all text-left"
                      >
                        <div className="flex justify-between text-[9px] font-black uppercase tracking-widest">
                          <span className={badgeClass}>{label}</span>
                          <span className="text-text-secondary" suppressHydrationWarning>
                            {date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} · {date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[11px] font-bold text-text-primary truncate" title={event.title}>{event.title}</p>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>

            {/* Block 3: Online Users */}
            <div className="space-y-2.5">
              <h5 className="text-[10px] font-black text-text-muted uppercase tracking-widest flex items-center gap-1.5">
                <Users size={12} className="text-success-500" /> Usuarios en línea
              </h5>
              <div className="p-3 bg-bg-muted rounded-2xl border border-border text-[10px] text-text-secondary space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-success-500 rounded-full animate-pulse" />
                  <span className="font-bold">Juan Pérez (Tú)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-success-500 rounded-full" />
                  <span className="font-medium">Prof. Carlos Mendoza</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-success-500 rounded-full" />
                  <span className="font-medium">Ana Gómez</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Central main content pane */}
        <main className={cn(
          "flex-1 min-w-0 transition-all duration-300",
          leftOpen ? "lg:pl-64" : "lg:pl-0",
          rightOpen ? "lg:pr-72" : "lg:pr-0"
        )}>
          {/* Overlay on mobile when sidebar is open */}
          {leftOpen && (
            <div 
              className="fixed inset-0 z-20 bg-black/45 lg:hidden"
              onClick={() => setLeftOpen(false)}
            />
          )}

          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}