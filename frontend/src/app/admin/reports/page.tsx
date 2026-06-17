'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';
import { 
  BarChart3, GraduationCap, Users, BookOpen, Layers, 
  UserCheck, ClipboardCheck, ArrowUpRight, TrendingUp,
  Percent, FileSpreadsheet, ShieldAlert
} from 'lucide-react';

interface Summary {
  totalCourses: number;
  activeCourses: number;
  totalUsers: number;
  activeEnrollments: number;
  coursesByCategory: { categoryId: string; categoryName: string; count: number }[];
}

interface EnrollmentStats {
  totalEnrollments: number;
  byRole: Record<string, number>;
  byStatus: Record<string, number>;
  byPeriod: { periodId: string; periodName: string; count: number }[];
}

interface GradeDistribution {
  total: number;
  average: number | null;
  buckets: { range: string; count: number }[];
}

interface CompletionRates {
  activities: {
    activityId: string;
    activityTitle: string;
    activityType: string;
    totalStudents: number;
    completedCount: number;
    completionRate: number;
  }[];
}

export default function ReportsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [courseId, setCourseId] = useState<string>('');
  const [enrollStats, setEnrollStats] = useState<EnrollmentStats | null>(null);
  const [gradeDist, setGradeDist] = useState<GradeDistribution | null>(null);
  const [completion, setCompletion] = useState<CompletionRates | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [courses, setCourses] = useState<{ id: string; fullName: string }[]>([]);

  const canView = hasAnyPermission(['org.view_reports']);

  useEffect(() => {
    if (!canView) return;
    setLoading(true);
    Promise.all([
      api.get<Summary>('/reports/institutionalSummary').catch(() => null),
      api.get<{ id: string; fullName: string }[]>('/courses').catch(() => []),
    ])
      .then(([s, c]) => {
        setSummary(s);
        setCourses(c);
        if (c.length > 0) setCourseId(c[0].id);
        setLoading(false);
      })
      .catch((e) => {
        if (e instanceof ApiError) {
          const b = e.body as { message?: string } | null;
          setError(b?.message || e.message);
        }
        setLoading(false);
      });
  }, [canView]);

  useEffect(() => {
    if (!canView || !courseId) return;
    Promise.all([
      api.get<EnrollmentStats>(`/reports/enrollment-stats?courseId=${courseId}`).catch(() => null),
      api.get<GradeDistribution>(`/reports/grade-distribution?courseId=${courseId}`).catch(() => null),
      api.get<CompletionRates>(`/reports/completion-rates?courseId=${courseId}`).catch(() => null),
    ]).then(([e, g, c]) => {
      setEnrollStats(e);
      setGradeDist(g);
      setCompletion(c);
    });
  }, [courseId, canView]);

  if (!canView) {
    return (
      <AppShell>
        <div className="max-w-md mx-auto mt-12 shadow-sm">
          <Card className="border-error-500/25 bg-error-500/5">
            <CardContent className="py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-error-500/10 text-error flex items-center justify-center mx-auto">
                <ShieldAlert size={24} />
              </div>
              <p className="text-error font-semibold">No tienes permisos para ver reportes institucionales</p>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  if (loading) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center py-20 gap-3 animate-fade-in">
          <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
          <p className="text-text-muted text-sm font-semibold">Cargando reportes institucionales…</p>
        </div>
      </AppShell>
    );
  }

  const maxBucketCount = Math.max(1, ...(gradeDist?.buckets.map((b) => b.count) || [1]));

  return (
    <AppShell>
      <div className="max-w-[1600px] mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap animate-fade-in-up">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-text-muted mb-1 uppercase tracking-wider">
              <BarChart3 size={12} className="text-primary-500" />
              <span>Analíticas y Métricas Globales</span>
            </div>
            <h1 className="text-3xl font-black text-text-primary tracking-tight">Reportes Institucionales</h1>
          </div>
        </div>

        {error && (
          <div className="bg-error/5 border border-error/20 text-error rounded-xl p-4 font-semibold text-sm animate-fade-in">
            {error}
          </div>
        )}

        {/* KPIs */}
        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5 animate-fade-in-up">
            <KpiCard label="Cursos Totales" value={summary.totalCourses} icon={BookOpen} color="primary" />
            <KpiCard label="Cursos Activos" value={summary.activeCourses} icon={TrendingUp} color="success" />
            <KpiCard label="Usuarios Registrados" value={summary.totalUsers} icon={Users} color="info" />
            <KpiCard label="Matrículas Activas" value={summary.activeEnrollments} icon={UserCheck} color="accent" />
          </div>
        )}

        {/* Categories Distribution */}
        {summary && summary.coursesByCategory.length > 0 && (
          <Card className="animate-fade-in-up border-border/80 shadow-sm">
            <CardHeader className="border-b border-border/60 pb-3.5 bg-bg-subtle/10 p-5">
              <CardTitle className="text-sm font-black flex items-center gap-2 text-text-primary">
                <Layers size={16} className="text-primary-500" />
                <span>Distribución de Cursos por Categoría</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {summary.coursesByCategory.map((c) => {
                  const pct = Math.round((c.count / Math.max(1, summary.totalCourses)) * 100);
                  return (
                    <div key={c.categoryId} className="p-4 bg-bg-subtle/50 border border-border/70 rounded-2xl space-y-2">
                      <div className="flex justify-between text-xs font-bold text-text-secondary">
                        <span className="truncate">{c.categoryName}</span>
                        <span className="font-mono text-text-primary">{c.count} cursos ({pct}%)</span>
                      </div>
                      <div className="h-2 w-full bg-bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-primary-500 to-indigo-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Course-specific detailed reports */}
        <div className="space-y-6 pt-4 border-t border-border/60 animate-fade-in-up">
          <div className="flex items-center gap-3 bg-bg-base border border-border/80 p-4 rounded-2xl shadow-sm max-w-md">
            <GraduationCap size={18} className="text-primary-500 flex-shrink-0" />
            <label className="text-xs font-bold text-text-primary uppercase tracking-wider whitespace-nowrap">Reporte de:</label>
            <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="rounded-xl text-xs font-bold w-full">
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Enrollment breakdown */}
            {enrollStats && (
              <Card className="border-border/80 shadow-sm">
                <CardHeader className="border-b border-border/60 pb-3.5 bg-bg-subtle/10 p-5">
                  <CardTitle className="text-sm font-black flex items-center gap-2 text-text-primary">
                    <Users size={16} className="text-primary-500" />
                    <span>Matriculados en Curso ({enrollStats.totalEnrollments})</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5 space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3.5 bg-bg-subtle/50 border border-border/60 rounded-xl space-y-2">
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-text-muted">Por Rol</p>
                      <div className="space-y-1.5">
                        {Object.entries(enrollStats.byRole).map(([k, v]) => (
                          <div key={k} className="flex justify-between items-center text-xs font-bold">
                            <span className="text-text-secondary capitalize">{k.toLowerCase()}s</span>
                            <Badge variant="primary" className="text-[9px] font-bold border-none px-2">{v}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="p-3.5 bg-bg-subtle/50 border border-border/60 rounded-xl space-y-2">
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-text-muted">Por Estado</p>
                      <div className="space-y-1.5">
                        {Object.entries(enrollStats.byStatus).map(([k, v]) => (
                          <div key={k} className="flex justify-between items-center text-xs font-bold">
                            <span className="text-text-secondary capitalize">{k.toLowerCase()}</span>
                            <Badge variant="info" className="text-[9px] font-bold border-none px-2">{v}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  
                  {enrollStats.byPeriod.length > 0 && (
                    <div className="p-3.5 bg-bg-subtle/50 border border-border/60 rounded-xl space-y-2">
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-text-muted">Distribución por Periodo Académico</p>
                      <div className="space-y-2">
                        {enrollStats.byPeriod.map((p) => (
                          <div key={p.periodId} className="flex justify-between items-center text-xs font-bold">
                            <span className="text-text-secondary">{p.periodName}</span>
                            <Badge variant="default" className="text-[9px] font-bold px-2">{p.count} alumnos</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Grade distribution using SVG Bar Chart */}
            {gradeDist && (
              <Card className="border-border/80 shadow-sm">
                <CardHeader className="border-b border-border/60 pb-3.5 bg-bg-subtle/10 p-5">
                  <CardTitle className="text-sm font-black flex items-center gap-2 text-text-primary">
                    <Percent size={16} className="text-accent-500" />
                    <span>Distribución de Calificaciones (Promedio: {gradeDist.average?.toFixed(2) ?? '—'})</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5">
                  {/* Native SVG Bar Chart */}
                  <div className="w-full h-48 bg-bg-subtle/30 rounded-2xl border border-border/50 p-4 flex flex-col justify-between">
                    <div className="flex items-end justify-between h-[120px] px-4 pt-2 relative">
                      <div className="absolute inset-x-0 bottom-0 h-px bg-border/80" />
                      
                      {gradeDist.buckets.map((b, bIdx) => {
                        const val = b.count;
                        const pct = Math.max(8, Math.round((val / maxBucketCount) * 100)); // Min height of 8% for visibility
                        return (
                          <div key={b.range} className="flex flex-col items-center flex-1 group relative">
                            {/* Hover Tooltip */}
                            <div className="absolute -top-7 bg-slate-900 text-white text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-sm z-10">
                              {val} alumnos
                            </div>
                            {/* Bar */}
                            <div 
                              className="w-10 sm:w-12 bg-gradient-to-t from-primary-600 to-indigo-500 rounded-t-lg transition-all duration-500 hover:from-primary-500 hover:to-indigo-400 cursor-pointer shadow-sm group-hover:shadow-[0_0_12px_rgba(77,133,255,0.2)]"
                              style={{ height: `${pct}%` }}
                            />
                            {/* Label */}
                            <span className="text-[10px] font-mono font-bold text-text-muted mt-2">{b.range}</span>
                          </div>
                        );
                      })}
                    </div>
                    
                    <div className="flex justify-between items-center text-[10px] font-bold text-text-muted pt-2 border-t border-border/45 mt-2 uppercase tracking-wider">
                      <span>Rango de Notas</span>
                      <span>Total de calificaciones: {gradeDist.total}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Activity completion rates */}
          {completion && completion.activities.length > 0 && (
            <Card className="border-border/80 shadow-sm">
              <CardHeader className="border-b border-border/60 pb-3.5 bg-bg-subtle/10 p-5">
                <CardTitle className="text-sm font-black flex items-center gap-2 text-text-primary">
                  <ClipboardCheck size={16} className="text-success" />
                  <span>Tasas de Completitud por Actividad Académica</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {completion.activities.map((a) => {
                    const pct = Math.round(a.completionRate * 100);
                    let color = 'from-error to-red-500';
                    let text = 'text-error';
                    if (pct >= 70) {
                      color = 'from-success to-emerald-500';
                      text = 'text-success';
                    } else if (pct >= 40) {
                      color = 'from-warning-500 to-orange-500';
                      text = 'text-warning-600 dark:text-warning-400';
                    }
                    
                    return (
                      <div key={a.activityId} className="p-4 bg-bg-subtle/50 border border-border/70 rounded-2xl space-y-2">
                        <div className="flex justify-between items-center text-xs font-bold text-text-secondary gap-3">
                          <span className="truncate flex-1">
                            {a.activityTitle}
                            <Badge variant="default" className="ml-1.5 text-[8px] font-bold bg-bg-muted uppercase text-text-muted border-none">
                              {a.activityType}
                            </Badge>
                          </span>
                          <span className={`font-mono ${text} shrink-0`}>
                            {a.completedCount}/{a.totalStudents} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-bg-muted rounded-full overflow-hidden">
                          <div 
                            className={`h-full bg-gradient-to-r ${color} rounded-full transition-all`} 
                            style={{ width: `${pct}%` }} 
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function KpiCard({
  label,
  value,
  icon: Icon,
  color = 'primary',
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  color?: 'primary' | 'success' | 'info' | 'warning' | 'error' | 'accent';
}) {
  const colorMap = {
    primary: 'text-primary-600 dark:text-primary-400 bg-primary-500/10 border-primary-500/10 hover:border-primary-500/30',
    success: 'text-success bg-success/10 border-success/10 hover:border-success/30',
    info: 'text-info bg-info/10 border-info/10 hover:border-info/30',
    warning: 'text-warning bg-warning/10 border-warning/10 hover:border-warning/30',
    error: 'text-error bg-error/10 border-error/10 hover:border-error/30',
    accent: 'text-accent-600 dark:text-accent-400 bg-accent-500/10 border-accent-500/10 hover:border-accent-500/30',
  };
  return (
    <Card className={`hover:shadow-md transition-all duration-300 rounded-2xl ${colorMap[color].split(' ')[2]} shadow-sm border-border/80`}>
      <CardContent className="p-5 flex items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">{label}</p>
          <p className="text-3xl font-black text-text-primary leading-none">
            {value}
          </p>
        </div>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm border border-border/40 ${colorMap[color].split(' ').slice(0,2).join(' ')}`}>
          <Icon size={20} />
        </div>
      </CardContent>
    </Card>
  );
}
