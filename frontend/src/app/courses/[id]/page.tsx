'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import { 
  BookOpen, Users, Calendar, Award, GraduationCap, 
  ChevronRight, Info, BookOpenCheck, Settings, 
  Bookmark, Mail, FileText, CheckCircle2, ChevronDown
} from 'lucide-react';

interface CourseDetail {
  id: string;
  fullName: string;
  shortName: string;
  summary: string | null;
  format: string;
  isVisible: boolean;
  maxStudents: number | null;
  startDate: string | null;
  endDate: string | null;
  enrollmentStart: string | null;
  enrollmentEnd: string | null;
  category: { id: string; name: string };
  academicPeriod: { id: string; name: string } | null;
  sections: Array<{
    id: string;
    title: string;
    summary: string | null;
    position: number;
    isVisible: boolean;
    activities: Array<{
      id: string;
      title: string;
      type: string;
      position: number;
      _count: { completions: number };
    }>;
  }>;
  _count: { enrollments: number; activities: number };
}

interface Student {
  id: string;
  role: string;
  status: string;
  user: { id: string; firstName: string; lastName: string; email: string };
}

const activityTypeIcons: Record<string, string> = {
  ASSIGNMENT: '📝',
  QUIZ: '✓',
  LESSON: '📖',
  FORUM: '💬',
  RESOURCE_FILE: '📎',
  RESOURCE_URL: '🔗',
  RESOURCE_PAGE: '📄',
  RESOURCE_FOLDER: '📁',
  LABEL: '🏷️',
  SCORM: '📦',
  LTI: '🔌',
};

const activityBorderColors: Record<string, string> = {
  ASSIGNMENT: 'border-l-[5px] border-l-accent-500',
  QUIZ: 'border-l-[5px] border-l-info-500',
  LESSON: 'border-l-[5px] border-l-success-500',
  FORUM: 'border-l-[5px] border-l-primary-500',
  RESOURCE_FILE: 'border-l-[5px] border-l-slate-400',
  RESOURCE_URL: 'border-l-[5px] border-l-slate-400',
  RESOURCE_PAGE: 'border-l-[5px] border-l-slate-400',
};

const activityTypeLabels: Record<string, string> = {
  ASSIGNMENT: 'Tarea',
  QUIZ: 'Cuestionario',
  LESSON: 'Lección',
  FORUM: 'Foro',
  RESOURCE_FILE: 'Archivo',
  RESOURCE_URL: 'Enlace',
  RESOURCE_PAGE: 'Página',
  SCORM: 'Paquete SCORM',
  LTI: 'Herramienta LTI',
};

export default function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollMsg, setEnrollMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'content' | 'participants' | 'info'>('content');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

  const canManage = hasAnyPermission(['course.manage_content']);
  const canEnroll = hasAnyPermission(['course.read']);

  const currentUser = useAuth().state?.user;
  const isEnrolled = currentUser
    ? students.some((s) => s.user.id === currentUser.id && s.status === 'ACTIVE')
    : false;

  useEffect(() => {
    Promise.all([
      api.get<CourseDetail>(`/courses/${id}`),
      api.get<Student[]>(`/courses/${id}/students`).catch(() => []),
      api.get<Student[]>(`/courses/${id}/teachers`).catch(() => []),
    ])
      .then(([c, s, t]) => {
        setCourse(c);
        setStudents(s);
        setTeachers(t);
        
        // Expand first section by default
        if (c.sections.length > 0) {
          setExpandedSections({ [c.sections[0].id]: true });
        }
        setLoading(false);
      })
      .catch((e) => {
        if (e instanceof ApiError) setError(e.message);
        setLoading(false);
      });
  }, [id]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [sectionId]: !prev[sectionId]
    }));
  };

  const handleEnroll = async () => {
    setEnrolling(true);
    setEnrollMsg(null);
    try {
      const me = await api.get<{ id: string }>('/auth/me');
      await api.post(`/courses/${id}/enrollments`, { userId: me.id, role: 'STUDENT' });
      setEnrollMsg('¡Matriculación exitosa! Recargando...');
      router.refresh();
      // Reload window to fetch updated enrollment list
      window.location.reload();
    } catch (e) {
      if (e instanceof ApiError) setEnrollMsg(`Error: ${e.message}`);
      else setEnrollMsg('Error al matricularse');
    }
    setEnrolling(false);
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center py-24 gap-3 animate-fade-in">
          <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
          <p className="text-text-muted text-sm font-semibold">Cargando detalles del curso…</p>
        </div>
      </AppShell>
    );
  }

  if (error || !course) {
    return (
      <AppShell>
        <Card className="max-w-md mx-auto mt-12 shadow-md">
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-error font-semibold">{error || 'Curso no encontrado'}</p>
            <Link href="/courses">
              <Button variant="outline" size="sm">← Volver al catálogo</Button>
            </Link>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {/* Navigation Breadcrumb */}
        <div className="animate-fade-in-up">
          <Link href="/courses" className="text-xs font-bold text-accent-500 hover:underline flex items-center gap-1">
            ← Catálogo de Cursos
          </Link>
        </div>

        {/* Course Header Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-900 via-primary-700 to-accent-600 text-white p-6 sm:p-8 shadow-xl animate-fade-in-up border border-transparent">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.08),transparent_60%)]" />
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 flex flex-col lg:flex-row justify-between gap-6">
            <div className="space-y-4 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary" className="bg-white/10 text-white border border-white/20 text-[9px] font-bold tracking-wider uppercase">
                  {course.category.name}
                </Badge>
                <Badge variant="default" className="bg-white/5 text-white/80 border border-white/10 text-[9px] font-bold tracking-wider uppercase">
                  {course.format}
                </Badge>
                {course.academicPeriod && (
                  <Badge variant="info" className="bg-info-500/20 text-info border border-info-500/30 text-[9px] font-bold tracking-wider uppercase">
                    {course.academicPeriod.name}
                  </Badge>
                )}
                <code className="text-[10px] text-white/50 font-mono font-bold uppercase tracking-wider bg-white/5 px-2 py-0.5 rounded border border-white/10">
                  {course.shortName}
                </code>
              </div>
              
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight text-white">
                {course.fullName}
              </h1>
              
              {course.summary && (
                <p className="text-slate-300 text-sm max-w-3xl leading-relaxed font-medium line-clamp-3">
                  {course.summary}
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2 min-w-[220px] justify-center">
              {canManage && (
                <Link href={`/courses/${course.id}/learn`} className="w-full">
                  <Button variant="primary" className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 border-none font-bold text-sm shadow-md py-2.5 rounded-xl">
                    <Settings size={16} />
                    <span>Gestionar Contenido</span>
                  </Button>
                </Link>
              )}
              
              <Link href={`/courses/${course.id}/gradebook`} className="w-full">
                <Button variant="outline" className="w-full font-bold text-sm border-white/20 text-white hover:bg-white/10 hover:text-white rounded-xl py-2.5">
                  <BookOpenCheck size={16} className="mr-2" />
                  <span>Libro de Calificaciones</span>
                </Button>
              </Link>

              {canEnroll && !isEnrolled && (
                <Button
                  variant="outline"
                  className="w-full font-bold text-sm border-accent-500/40 text-accent-500 hover:bg-accent-500/10 hover:text-accent-500 rounded-xl py-2.5"
                  onClick={handleEnroll}
                  loading={enrolling}
                >
                  Matricularme
                </Button>
              )}

              {isEnrolled && (
                <div className="flex items-center justify-center gap-1.5 py-2 px-3 bg-success-500/10 border border-success/20 text-success rounded-xl text-xs font-bold uppercase tracking-wider">
                  <CheckCircle2 size={14} />
                  <span>Matriculado</span>
                </div>
              )}
            </div>
          </div>

          {enrollMsg && (
            <div className="mt-4 p-3.5 bg-info/15 border border-info-500/20 text-info rounded-xl text-xs font-bold tracking-wide animate-fade-in flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-info-500 animate-ping" />
              <span>{enrollMsg}</span>
            </div>
          )}

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10 text-white/80">
            <div className="space-y-0.5">
              <p className="text-[10px] text-white/40 font-extrabold uppercase tracking-widest">Alumnos Matriculados</p>
              <p className="text-xl font-black text-white">{course._count.enrollments}</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] text-white/40 font-extrabold uppercase tracking-widest">Actividades totales</p>
              <p className="text-xl font-black text-white">{course._count.activities}</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] text-white/40 font-extrabold uppercase tracking-widest">Cupo máximo</p>
              <p className="text-xl font-black text-white">{course.maxStudents || 'Ilimitado'}</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] text-white/40 font-extrabold uppercase tracking-widest">Fecha de Inicio / Fin</p>
              <p className="text-xs font-bold text-white leading-normal" suppressHydrationWarning>
                {course.startDate ? new Date(course.startDate).toLocaleDateString() : '—'} a{' '}
                {course.endDate ? new Date(course.endDate).toLocaleDateString() : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-border/60 gap-1 sm:gap-2 animate-fade-in-up">
          <button
            onClick={() => setActiveTab('content')}
            className={cn(
              "px-4 py-3 text-sm font-bold tracking-tight transition-all relative border-b-2 -mb-[2px]",
              activeTab === 'content'
                ? "border-accent-500 text-accent-500 font-extrabold"
                : "border-transparent text-text-secondary hover:text-text-primary"
            )}
          >
            <span className="flex items-center gap-1.5">
              <BookOpen size={16} /> Contenido del Curso
            </span>
          </button>

          <button
            onClick={() => setActiveTab('participants')}
            className={cn(
              "px-4 py-3 text-sm font-bold tracking-tight transition-all relative border-b-2 -mb-[2px]",
              activeTab === 'participants'
                ? "border-accent-500 text-accent-500 font-extrabold"
                : "border-transparent text-text-secondary hover:text-text-primary"
            )}
          >
            <span className="flex items-center gap-1.5">
              <Users size={16} /> Participantes ({teachers.length + students.length})
            </span>
          </button>

          <button
            onClick={() => setActiveTab('info')}
            className={cn(
              "px-4 py-3 text-sm font-bold tracking-tight transition-all relative border-b-2 -mb-[2px]",
              activeTab === 'info'
                ? "border-accent-500 text-accent-500 font-extrabold"
                : "border-transparent text-text-secondary hover:text-text-primary"
            )}
          >
            <span className="flex items-center gap-1.5">
              <Info size={16} /> Detalles e Información
            </span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="animate-fade-in-up">
          {/* TAB 1: Content Sections */}
          {activeTab === 'content' && (
            <div className="space-y-4">
              {course.sections.length === 0 && (
                <Card>
                  <CardContent className="text-center py-16 text-text-muted space-y-2">
                    <span className="text-3xl">📭</span>
                    <p className="font-semibold text-sm">Este curso aún no cuenta con temas ni actividades.</p>
                  </CardContent>
                </Card>
              )}

              {course.sections.map((section) => {
                const isExpanded = !!expandedSections[section.id];
                return (
                  <Card key={section.id} className="overflow-hidden border-border/80 shadow-sm transition-all duration-300">
                    {/* Accordion Trigger */}
                    <div 
                      onClick={() => toggleSection(section.id)}
                      className={cn(
                        "flex items-center justify-between p-5 cursor-pointer bg-bg-base hover:bg-bg-subtle transition-colors select-none",
                        isExpanded && "border-b border-border/55"
                      )}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-primary-500/10 text-primary-600 dark:bg-primary-500/25 dark:text-primary-400 flex items-center justify-center text-xs font-black flex-shrink-0 shadow-sm border border-primary-500/20">
                          {section.position + 1}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-black text-text-primary text-base leading-tight group-hover:text-primary-600 transition-colors">
                            {section.title}
                          </h3>
                          {section.summary && (
                            <p className="text-[11px] text-text-muted font-medium mt-1 line-clamp-1">
                              {section.summary}
                            </p>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        <Badge variant="primary" className="text-[9px] font-bold">
                          {section.activities.length} {section.activities.length === 1 ? 'actividad' : 'actividades'}
                        </Badge>
                        <ChevronDown 
                          size={18} 
                          className={cn("text-text-muted transition-transform duration-300", isExpanded && "rotate-180")} 
                        />
                      </div>
                    </div>

                    {/* Accordion Content */}
                    {isExpanded && (
                      <CardContent className="p-4 bg-bg-subtle/20">
                        {section.activities.length === 0 ? (
                          <p className="text-center py-6 text-xs text-text-muted font-medium italic">
                            No hay actividades asignadas a esta sección.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {section.activities.map((act) => {
                              const getActivityLink = () => {
                                if (act.type === 'ASSIGNMENT') return `/courses/${id}/assignments/${act.id}`;
                                if (act.type === 'QUIZ') return `/courses/${id}/quizzes/${act.id}`;
                                if (act.type === 'LESSON') return `/courses/${id}/lessons/${act.id}`;
                                if (act.type === 'FORUM') return `/courses/${id}/forums/${act.id}`;
                                if (act.type === 'SCORM') return `/courses/${id}/scorm/${act.id}`;
                                return null;
                              };
                              
                              const link = getActivityLink();
                              const borderStyle = activityBorderColors[act.type] || 'border-l-[5px] border-l-slate-300';
                              const label = activityTypeLabels[act.type] || act.type;
                              
                              const itemContent = (
                                <div className={cn(
                                  "flex items-center gap-4 p-4 bg-bg-base border border-border/80 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 hover:border-primary-500/20",
                                  borderStyle
                                )}>
                                  <div className="text-2xl w-10 h-10 rounded-xl bg-bg-subtle border border-border/50 flex items-center justify-center shadow-inner flex-shrink-0">
                                    {activityTypeIcons[act.type] || '•'}
                                  </div>
                                  
                                  <div className="flex-1 min-w-0">
                                    <h4 className="text-sm font-extrabold text-text-primary leading-snug group-hover:text-primary-600 transition-colors">
                                      {act.title}
                                    </h4>
                                    <p className="text-[10px] text-text-muted font-bold tracking-wider uppercase mt-1">
                                      {label}
                                    </p>
                                  </div>
                                  
                                  <ChevronRight size={16} className="text-text-muted opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                                </div>
                              );

                              return (
                                <li key={act.id} className="group">
                                  {link ? (
                                    <Link href={link} className="block select-none">
                                      {itemContent}
                                    </Link>
                                  ) : (
                                    itemContent
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </CardContent>
                    )}
                  </Card>
                );
              })}
            </div>
          )}

          {/* TAB 2: Participants */}
          {activeTab === 'participants' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Docentes */}
              <div className="lg:col-span-1 space-y-4">
                <h3 className="text-base font-black text-text-primary tracking-tight flex items-center gap-2">
                  <Bookmark size={16} className="text-accent-500" />
                  <span>Docentes Asignados</span>
                </h3>
                
                {teachers.length === 0 ? (
                  <Card className="p-6 text-center text-text-muted italic text-xs font-semibold">
                    Sin docentes asignados en este curso.
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {teachers.map((t) => (
                      <Card key={t.id} className="overflow-hidden hover:border-primary-400/35 transition-colors duration-300">
                        <CardContent className="p-4 flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-accent-500 to-orange-600 text-white flex items-center justify-center text-sm font-bold shadow-md">
                            {t.user.firstName?.[0]}{t.user.lastName?.[0]}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-text-primary leading-tight">
                              {t.user.firstName} {t.user.lastName}
                            </p>
                            <p className="text-xs text-text-muted font-medium flex items-center gap-1 mt-0.5">
                              <Mail size={11} />
                              <span className="truncate">{t.user.email}</span>
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              {/* Estudiantes */}
              <div className="lg:col-span-2 space-y-4">
                <h3 className="text-base font-black text-text-primary tracking-tight flex items-center gap-2">
                  <GraduationCap size={16} className="text-primary-500" />
                  <span>Compañeros de Clase ({students.length})</span>
                </h3>
                
                {students.length === 0 ? (
                  <Card className="p-8 text-center text-text-muted font-semibold text-sm">
                    No hay estudiantes matriculados todavía.
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1">
                    {students.map((s) => (
                      <Card key={s.id} className="overflow-hidden hover:border-primary-400/30 transition-colors duration-300">
                        <CardContent className="p-3.5 flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-primary-500 to-indigo-600 text-white flex items-center justify-center text-xs font-bold shadow-sm">
                            {s.user.firstName?.[0]}{s.user.lastName?.[0]}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-text-primary truncate">
                              {s.user.firstName} {s.user.lastName}
                            </p>
                            <p className="text-[10px] text-text-muted truncate mt-0.5 flex items-center gap-0.5">
                              <Mail size={10} />
                              <span>{s.user.email}</span>
                            </p>
                          </div>
                          <Badge variant="success" className="text-[8px] font-extrabold uppercase tracking-widest px-1.5 py-0.5 rounded bg-success/10 border-none">
                            Activo
                          </Badge>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Academic Details / Info */}
          {activeTab === 'info' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Summary */}
              <Card className="md:col-span-2 shadow-sm border-border">
                <CardHeader className="border-b border-border/60 pb-3">
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <FileText size={16} className="text-primary-500" />
                    <span>Descripción y Resumen del Curso</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-5">
                  <div className="font-reading text-sm text-text-secondary leading-relaxed space-y-4 whitespace-pre-line">
                    {course.summary || "No hay un resumen disponible para este curso en este momento."}
                  </div>
                </CardContent>
              </Card>

              {/* Course Meta Info */}
              <div className="space-y-4">
                <Card className="shadow-sm border-border">
                  <CardHeader className="border-b border-border/60 pb-3">
                    <CardTitle className="text-base font-bold flex items-center gap-2">
                      <Calendar size={16} className="text-accent-500" />
                      <span>Calendario y Fechas</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-5 space-y-4">
                    <div className="space-y-1">
                      <p className="text-[10px] text-text-muted font-extrabold uppercase tracking-wider">Inicio de Clases</p>
                      <p className="text-sm font-bold text-text-primary" suppressHydrationWarning>
                        {course.startDate ? new Date(course.startDate).toLocaleDateString('es-ES', { dateStyle: 'long' }) : 'No definida'}
                      </p>
                    </div>
                    <div className="space-y-1 border-t border-border/55 pt-3">
                      <p className="text-[10px] text-text-muted font-extrabold uppercase tracking-wider">Fin de Clases</p>
                      <p className="text-sm font-bold text-text-primary" suppressHydrationWarning>
                        {course.endDate ? new Date(course.endDate).toLocaleDateString('es-ES', { dateStyle: 'long' }) : 'No definida'}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="shadow-sm border-border">
                  <CardHeader className="border-b border-border/60 pb-3">
                    <CardTitle className="text-base font-bold flex items-center gap-2">
                      <GraduationCap size={16} className="text-success" />
                      <span>Estructura de Evaluación</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-5 space-y-3 text-xs font-semibold text-text-secondary">
                    <div className="flex justify-between items-center py-1.5 border-b border-border/50">
                      <span>Cuestionarios</span>
                      <Badge variant="primary" className="text-[9px] font-extrabold">Auto-evaluados</Badge>
                    </div>
                    <div className="flex justify-between items-center py-1.5 border-b border-border/50">
                      <span>Tareas Entregables</span>
                      <Badge variant="primary" className="text-[9px] font-extrabold">Calificación docente</Badge>
                    </div>
                    <div className="flex justify-between items-center py-1.5">
                      <span>Nota de Aprobación</span>
                      <span className="font-mono text-success text-sm font-bold">7.0 / 10.0</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
