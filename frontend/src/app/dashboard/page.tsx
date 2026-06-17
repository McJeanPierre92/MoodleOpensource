'use client';

import { useAuth } from '@/lib/auth-context';
import { hasAnyPermission } from '@/lib/auth';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { 
  Users, Shield, Building2, BarChart3, ScrollText, 
  BookOpen, GraduationCap, FolderTree, ArrowRight,
  Sparkles, Award, ClipboardCheck, CalendarDays
} from 'lucide-react';

interface Course {
  id: string;
  fullName: string;
  shortName: string;
  _count: { enrollments: number; sections: number; activities: number };
}

export default function DashboardPage() {
  const { state } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);

  useEffect(() => {
    if (!state || !state.user) return;
    api.get<Course[]>('/courses')
      .then(setCourses)
      .catch(() => {})
      .finally(() => setCoursesLoading(false));
  }, [state]);

  if (!state || !state.user) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
        </div>
      </AppShell>
    );
  }

  const user = state.user;
  const isAdmin = hasAnyPermission(['user.create', 'org.manage', 'user.manage_roles']);
  const org = user.organizations[0];

  const adminActions = [
    { href: '/admin/users', label: 'Usuarios', icon: Users, desc: 'Gestión de cuentas' },
    { href: '/admin/roles', label: 'Roles y permisos', icon: Shield, desc: 'RBAC y seguridad' },
    { href: '/admin/organizations', label: 'Organizaciones', icon: Building2, desc: 'Multi-tenancy' },
    { href: '/admin/reports', label: 'Reportes', icon: BarChart3, desc: 'Analíticas del LMS' },
    { href: '/admin/audit-log', label: 'Auditoría', icon: ScrollText, desc: 'Registro de cambios' },
    { href: '/admin/courses', label: 'Gestión cursos', icon: GraduationCap, desc: 'Crear e impartir' },
    { href: '/admin/categories', label: 'Categorías', icon: FolderTree, desc: 'Clasificación de cursos' },
  ];

  // Calculate quick stats
  const totalCourses = courses.length;
  const totalActivities = courses.reduce((acc, curr) => acc + (curr._count?.activities || 0), 0);
  const totalSections = courses.reduce((acc, curr) => acc + (curr._count?.sections || 0), 0);

  return (
    <AppShell>
      <div className="space-y-8 max-w-[1600px] mx-auto text-text-primary">
        {/* Welcome & Course Progress Header Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch animate-fade-in-up">
          {/* Welcome Banner */}
          <div className="lg:col-span-2 relative overflow-hidden rounded-3xl bg-gradient-to-r from-bg-muted to-bg-base border border-border p-6 sm:p-8 flex flex-col justify-between shadow-xl">
            <div className="absolute top-0 right-0 w-64 h-64 glow-accent rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-48 h-48 glow-primary rounded-full blur-3xl pointer-events-none" />
            
            <div className="space-y-3 relative z-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 badge-accent rounded-xl text-[10px] font-black uppercase tracking-wider">
                <Sparkles size={12} className="animate-pulse" />
                <span>Panel de Control</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                ¡Hola de nuevo, <span className="premium-gradient-text">{user.firstName}</span>!
              </h1>
              <p className="text-text-secondary text-sm max-w-xl font-medium">
                Te damos la bienvenida a tu portal de aprendizaje. Aquí puedes retomar tus clases y administrar tus cursos de manera ágil.
              </p>
            </div>
            
            <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-border pt-5 text-xs text-text-secondary">
              <div className="flex items-center gap-2">
                <CalendarDays size={16} className="text-accent-500" />
                <span className="font-bold" suppressHydrationWarning>
                  {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' })}
                </span>
              </div>
              <span className="text-border">•</span>
              <div className="flex items-center gap-2">
                <Building2 size={16} className="text-primary-500" />
                <span className="font-bold">{org?.name || 'Moodle OpenSource'}</span>
              </div>
            </div>
          </div>

          {/* Overall Course Progress Widget (Figma style) */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-tr from-bg-muted to-bg-base border border-border p-6 flex flex-col justify-between shadow-xl">
            <div className="space-y-1">
              <p className="text-xs font-black text-text-muted uppercase tracking-widest">Mi Progreso</p>
              <h3 className="text-lg font-black text-text-primary">Avance General</h3>
            </div>

            <div className="flex items-center justify-between gap-4 my-4">
              <div className="relative w-20 h-20 flex-shrink-0 flex items-center justify-center">
                {/* SVG Ring Progress */}
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-border"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-accent-500"
                    strokeDasharray="60, 100"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="absolute text-sm font-black">60%</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-accent-500" />
                  <div>
                    <p className="font-bold text-text-primary">En curso</p>
                    <p className="text-[10px] text-text-muted font-black">{coursesLoading ? '...' : totalCourses} cursos</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-border" />
                  <div>
                    <p className="font-bold text-text-primary">Completados</p>
                    <p className="text-[10px] text-text-muted font-black">0 cursos</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="w-full bg-border h-1.5 rounded-full overflow-hidden">
              <div className="bg-accent-500 h-full w-[60%] rounded-full" />
            </div>
          </div>
        </div>

        {/* Quick Stats Banner */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in-up">
          {[
            { label: 'Cursos Inscritos', val: totalCourses, icon: BookOpen, color: 'text-primary-500' },
            { label: 'Actividades', val: totalActivities, icon: ClipboardCheck, color: 'text-indigo-500' },
            { label: 'Organizaciones', val: user.organizations.length, icon: Building2, color: 'text-orange-500' },
            { label: 'Rol Actual', val: org?.role || 'Estudiante', icon: Award, color: 'text-success-500', isText: true }
          ].map((item, i) => (
            <div key={i} className="p-4 bg-bg-base border border-border rounded-2xl flex items-center gap-4 shadow-sm hover:border-accent-500 transition-all">
              <div className={cn("w-10 h-10 rounded-xl bg-bg-muted flex items-center justify-center shadow-inner", item.color)}>
                <item.icon size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-[9px] text-text-muted font-black uppercase tracking-wider">{item.label}</p>
                <p className={cn("font-black text-text-primary truncate mt-0.5", item.isText ? 'text-sm capitalize' : 'text-xl')}>
                  {coursesLoading && !item.isText ? '...' : item.val}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Courses & Admin Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Central Area: Course Catalog */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Courses Catalog Card */}
            <div className="bg-bg-base border border-border rounded-3xl p-6 shadow-sm space-y-6 animate-fade-in-up">
              <div className="flex items-center justify-between pb-4 border-b border-border">
                <h3 className="font-black text-lg text-text-primary flex items-center gap-2">
                  <BookOpen size={20} className="text-accent-500" />
                  <span>Mis Cursos Académicos</span>
                </h3>
                <Link href="/courses" className="text-xs font-bold text-accent-500 hover:underline flex items-center gap-0.5">
                  Ver todos <ArrowRight size={12} />
                </Link>
              </div>

              {coursesLoading ? (
                <div className="space-y-3 py-6">
                  <div className="h-28 bg-bg-muted animate-pulse rounded-2xl" />
                  <div className="h-28 bg-bg-muted animate-pulse rounded-2xl" />
                </div>
              ) : courses.length === 0 ? (
                <div className="text-center py-12 text-text-muted space-y-3">
                  <span className="text-3xl">📚</span>
                  <p className="text-sm font-semibold">No estás matriculado en ningún curso actualmente.</p>
                  <Link href="/courses">
                    <button className="px-4 py-2 bg-accent-500 text-white rounded-xl text-xs font-bold hover:bg-accent-600 transition-all">
                      Explorar Catálogo
                    </button>
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {courses.map((course, idx) => {
                    // Generate dynamic simulated progress for visual excellence
                    const progress = idx === 0 ? 75 : idx === 1 ? 40 : idx === 2 ? 15 : 50;
                    // Dynamic abstract gradient header
                    const gradient = idx % 3 === 0 
                      ? 'from-blue-600 via-indigo-600 to-accent-600'
                      : idx % 3 === 1 
                        ? 'from-pink-600 via-purple-600 to-indigo-600'
                        : 'from-cyan-500 via-blue-500 to-indigo-600';

                    return (
                      <div key={course.id} className="group overflow-hidden bg-bg-muted border border-border hover:border-accent-500 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between">
                        {/* Course Card Banner */}
                        <div className={cn("h-24 bg-gradient-to-tr p-4 flex flex-col justify-between text-white relative", gradient)}>
                          <div className="absolute inset-0 bg-black/10" />
                          <div className="relative z-10 flex items-center justify-between">
                            <span className="px-2 py-0.5 bg-white/20 text-white text-[9px] font-black uppercase tracking-wider rounded border border-white/10">
                              {course.shortName}
                            </span>
                            <span className="text-xs font-black">{progress}%</span>
                          </div>
                          <h4 className="relative z-10 font-black text-sm tracking-tight line-clamp-2" title={course.fullName}>
                            {course.fullName}
                          </h4>
                        </div>

                        {/* Course Card Body */}
                        <div className="p-4 space-y-4">
                          <div className="space-y-1 text-xs text-text-secondary">
                            <div className="flex justify-between font-bold">
                              <span>Progreso del curso</span>
                              <span>{progress}%</span>
                            </div>
                            <div className="w-full bg-border h-1.5 rounded-full overflow-hidden">
                              <div className="bg-accent-500 h-full rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
                            </div>
                          </div>

                          <div className="flex justify-between items-center text-[10px] text-text-muted font-bold pt-1 border-t border-border">
                            <span>{course._count?.activities || 0} Actividades</span>
                            <span>{course._count?.sections || 0} Secciones</span>
                          </div>

                          <Link href={`/courses/${course.id}`} className="block w-full">
                            <button className="w-full py-2.5 rounded-xl text-xs font-black bg-bg-base border border-border/80 text-text-primary group-hover:bg-accent-500 group-hover:text-white group-hover:border-transparent transition-all flex items-center justify-center gap-1">
                              <span>Continuar Aprendizaje</span>
                              <ArrowRight size={12} className="opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                            </button>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Organizations details */}
            <div className="bg-bg-base border border-border/80 rounded-3xl p-6 shadow-sm space-y-4 animate-fade-in-up">
              <h3 className="font-black text-base text-text-primary flex items-center gap-2">
                <Building2 size={16} className="text-primary-500" />
                <span>Mis Organizaciones Educativas</span>
              </h3>
              {user.organizations.length === 0 ? (
                <p className="text-text-muted text-xs py-4 text-center font-medium">No perteneces a ninguna organización.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {user.organizations.map((o) => (
                    <div key={o.id} className="relative overflow-hidden p-4 bg-bg-muted/40 rounded-2xl border border-border/60 group hover:border-accent-500/20 transition-all">
                      <div className="flex items-center justify-between gap-3 relative z-10">
                        <div className="space-y-0.5">
                          <p className="font-bold text-xs text-text-primary">{o.name}</p>
                          <p className="text-[9px] text-text-muted font-mono font-bold">/{o.slug}</p>
                        </div>
                        <Badge variant="primary" className="text-[8px] font-black uppercase tracking-widest px-1.5 bg-accent-500/10 text-accent-500 border-none">{o.role}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Right Area: Admin Actions */}
          {isAdmin && (
            <div className="space-y-6 animate-fade-in-up">
              <div className="bg-bg-base border border-border/80 rounded-3xl p-6 shadow-sm space-y-4">
                <h3 className="font-black text-lg text-text-primary flex items-center gap-2">
                  <Shield size={18} className="text-accent-500" />
                  <span>Administración</span>
                </h3>
                <div className="divide-y divide-border/40">
                  {adminActions.map(({ href, label, icon: Icon, desc }) => (
                    <Link key={href} href={href} className="flex items-center gap-3.5 py-3 group first:pt-1 last:pb-1">
                      <div className="w-9 h-9 rounded-xl bg-bg-muted border border-border/60 flex items-center justify-center text-text-muted group-hover:bg-accent-500/10 group-hover:border-accent-500/20 group-hover:text-accent-500 transition-all duration-300">
                        <Icon size={16} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-black text-text-primary group-hover:text-accent-500 transition-colors leading-tight">{label}</p>
                        <p className="text-[10px] text-text-muted font-medium mt-0.5 leading-none">{desc}</p>
                      </div>
                      <ArrowRight size={12} className="text-text-muted opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}