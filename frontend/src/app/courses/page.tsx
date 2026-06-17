'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';
import { BookOpen, Search, Filter, Layers, GraduationCap, ClipboardCopy } from 'lucide-react';

interface Course {
  id: string;
  fullName: string;
  shortName: string;
  summary: string | null;
  format: string;
  isVisible: boolean;
  maxStudents: number | null;
  startDate: string | null;
  endDate: string | null;
  category: { id: string; name: string };
  academicPeriod: { id: string; name: string } | null;
  _count: { enrollments: number; sections: number; activities: number };
}

interface Category {
  id: string;
  name: string;
}

const formatLabels: Record<string, string> = {
  TOPICS: 'Temas',
  WEEKS: 'Semanal',
  SOCIAL: 'Social',
};

// Gradient patterns for course headers based on index or category
const headerGradients = [
  'from-blue-600 to-indigo-600',
  'from-violet-600 to-purple-600',
  'from-emerald-600 to-teal-600',
  'from-rose-600 to-pink-600',
  'from-amber-600 to-orange-600',
  'from-sky-600 to-cyan-600',
];

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');

  useEffect(() => {
    Promise.all([
      api.get<Course[]>('/courses'),
      api.get<Category[]>('/categories').catch(() => [] as Category[]),
    ])
      .then(([c, cats]) => {
        setCourses(c);
        setCategories(cats);
        setLoading(false);
      })
      .catch((e) => {
        if (e instanceof ApiError) setError(e.message);
        else setError('Error al cargar cursos');
        setLoading(false);
      });
  }, []);

  const filtered = courses.filter((c) => {
    if (categoryId && c.category.id !== categoryId) return false;
    if (search) {
      const q = search.toLowerCase();
      if (
        !c.fullName.toLowerCase().includes(q) &&
        !c.shortName.toLowerCase().includes(q) &&
        !(c.summary?.toLowerCase().includes(q))
      ) {
        return false;
      }
    }
    return c.isVisible;
  });

  return (
    <AppShell>
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap animate-fade-in-up">
          <div>
            <h1 className="text-3xl font-extrabold text-text-primary tracking-tight">Catálogo de Cursos</h1>
            <p className="text-text-muted mt-1 font-medium">
              Explora los programas formativos y las aulas de aprendizaje disponibles.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-text-muted bg-bg-base border border-border px-3 py-1.5 rounded-xl shadow-sm">
            <Badge variant="primary" className="text-[10px] font-bold">{filtered.length}</Badge>
            <span className="font-semibold">Cursos disponibles</span>
          </div>
        </div>

        {/* Filter Card */}
        <Card className="animate-fade-in-up shadow-sm">
          <CardContent className="p-5">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="relative flex-1 w-full">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <Input
                  placeholder="Buscar por nombre, código o descripción…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10 py-2.5 rounded-xl"
                />
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <Filter size={16} className="text-text-muted hidden sm:inline" />
                <Select 
                  value={categoryId} 
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="rounded-xl min-w-[200px] w-full"
                >
                  <option value="">Todas las categorías</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3 animate-fade-in">
            <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
            <p className="text-text-muted text-sm font-semibold">Cargando catálogo de cursos…</p>
          </div>
        )}

        {error && (
          <div className="bg-error/5 border border-error/20 text-error rounded-xl p-4 font-medium animate-fade-in">
            {error}
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <Card className="animate-fade-in shadow-sm">
            <CardContent className="text-center py-16 space-y-3">
              <div className="text-4xl">📚</div>
              <p className="text-text-muted font-semibold">No se encontraron cursos que coincidan con tu búsqueda.</p>
            </CardContent>
          </Card>
        )}

        {/* Courses Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in-up">
          {filtered.map((course, idx) => {
            const gradient = headerGradients[idx % headerGradients.length];
            return (
              <Link key={course.id} href={`/courses/${course.id}`} className="block group">
                <Card className="h-full border-border/80 hover:border-primary-400/50 hover:shadow-xl transition-all duration-300 rounded-2xl overflow-hidden hover:-translate-y-1 shadow-sm flex flex-col justify-between">
                  <div>
                    {/* Header Image Gradient */}
                    <div className={`h-24 bg-gradient-to-tr ${gradient} p-4 flex flex-col justify-between relative overflow-hidden`}>
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.15),transparent_60%)]" />
                      <div className="flex items-start justify-between relative z-10">
                        <Badge variant="primary" className="bg-white/20 border border-white/20 text-white text-[9px] font-extrabold uppercase tracking-wider backdrop-blur-md">
                          {course.category.name}
                        </Badge>
                        <Badge variant="default" className="bg-black/20 border border-white/10 text-white text-[9px] font-extrabold uppercase tracking-wider backdrop-blur-md">
                          {formatLabels[course.format] || course.format}
                        </Badge>
                      </div>
                      <div className="text-white/60 text-[10px] font-mono font-bold tracking-widest relative z-10 uppercase">
                        {course.shortName}
                      </div>
                    </div>

                    <CardHeader className="pt-5 pb-2">
                      <CardTitle className="text-lg font-black text-text-primary line-clamp-2 leading-tight group-hover:text-primary-600 transition-colors">
                        {course.fullName}
                      </CardTitle>
                      {course.summary && (
                        <CardDescription className="line-clamp-2 mt-2 font-medium text-xs text-text-muted leading-relaxed">
                          {course.summary}
                        </CardDescription>
                      )}
                    </CardHeader>
                  </div>

                  <CardContent className="pt-2 pb-5 space-y-4">
                    {course.academicPeriod && (
                      <div className="flex items-center gap-1">
                        <Badge variant="info" className="text-[10px] font-bold uppercase tracking-wider">
                          Periodo: {course.academicPeriod.name}
                        </Badge>
                      </div>
                    )}
                    
                    <div className="grid grid-cols-3 gap-2 pt-4 border-t border-border/60 text-center">
                      <div className="space-y-0.5">
                        <p className="text-lg font-black text-text-primary leading-none">
                          {course._count?.enrollments || 0}
                        </p>
                        <p className="text-[9px] text-text-muted font-extrabold uppercase tracking-widest">Alumnos</p>
                      </div>
                      <div className="space-y-0.5 border-x border-border/55">
                        <p className="text-lg font-black text-text-primary leading-none">
                          {course._count?.sections || 0}
                        </p>
                        <p className="text-[9px] text-text-muted font-extrabold uppercase tracking-widest">Temas</p>
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-lg font-black text-text-primary leading-none">
                          {course._count?.activities || 0}
                        </p>
                        <p className="text-[9px] text-text-muted font-extrabold uppercase tracking-widest">Tareas</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
