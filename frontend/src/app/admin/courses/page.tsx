'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface Course {
  id: string;
  fullName: string;
  shortName: string;
  summary: string | null;
  format: string;
  isVisible: boolean;
  maxStudents: number | null;
  category: { id: string; name: string };
  _count: { enrollments: number };
}

interface Category {
  id: string;
  name: string;
}

interface Period {
  id: string;
  name: string;
}

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    shortName: '',
    summary: '',
    categoryId: '',
    academicPeriodId: '',
    format: 'TOPICS',
    maxStudents: '',
  });

  const canCreate = hasAnyPermission(['course.create']);
  const canDelete = hasAnyPermission(['course.delete']);

  const load = async () => {
    try {
      const [c, cats, pers] = await Promise.all([
        api.get<Course[]>('/courses'),
        api.get<Category[]>('/categories').catch(() => [] as Category[]),
        api.get<Period[]>('/academic-periods').catch(() => [] as Period[]),
      ]);
      setCourses(c);
      setCategories(cats);
      setPeriods(pers);
      setLoading(false);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const body: any = {
        fullName: form.fullName,
        shortName: form.shortName.toUpperCase(),
        summary: form.summary || undefined,
        categoryId: form.categoryId,
        format: form.format,
      };
      if (form.academicPeriodId) body.academicPeriodId = form.academicPeriodId;
      if (form.maxStudents) body.maxStudents = parseInt(form.maxStudents, 10);

      await api.post('/courses', body);
      setForm({ fullName: '', shortName: '', summary: '', categoryId: '', academicPeriodId: '', format: 'TOPICS', maxStudents: '' });
      setCreating(false);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const body = e.body as { message?: string } | null;
        setError(body?.message || e.message);
      } else {
        setError(e instanceof Error ? e.message : 'Error');
      }
    }
  };

  const onDelete = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar el curso "${name}"? Esta acción no se puede deshacer.`)) return;
    try {
      await api.delete(`/courses/${id}`);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const body = e.body as { message?: string } | null;
        setError(body?.message || e.message);
      }
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Gestión de cursos</h1>
            <p className="text-text-muted text-sm mt-1">
              Crea, edita y administra los cursos de la organización
            </p>
          </div>
          {canCreate && (
            <Button onClick={() => setCreating((c) => !c)}>
              {creating ? 'Cancelar' : '+ Nuevo curso'}
            </Button>
          )}
        </div>

        {error && (
          <div className="bg-error/10 border border-error/20 text-error rounded-md p-3 text-sm">
            {error}
          </div>
        )}

        {creating && (
          <Card>
            <CardHeader>
              <CardTitle>Crear nuevo curso</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={onCreate} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Nombre completo *
                  </label>
                  <Input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Programación I"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Código corto *
                  </label>
                  <Input
                    required
                    value={form.shortName}
                    onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                    placeholder="PROG1"
                    pattern="[A-Za-z0-9_-]+"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Resumen
                  </label>
                  <Textarea
                    value={form.summary}
                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                    placeholder="Descripción breve del curso…"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Categoría *
                  </label>
                  <Select
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  >
                    <option value="">Seleccionar…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Período académico
                  </label>
                  <Select
                    value={form.academicPeriodId}
                    onChange={(e) => setForm({ ...form, academicPeriodId: e.target.value })}
                  >
                    <option value="">Sin período</option>
                    {periods.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Formato
                  </label>
                  <Select
                    value={form.format}
                    onChange={(e) => setForm({ ...form, format: e.target.value })}
                  >
                    <option value="TOPICS">Temas</option>
                    <option value="WEEKS">Semanal</option>
                    <option value="SOCIAL">Social</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Cupo máximo
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={form.maxStudents}
                    onChange={(e) => setForm({ ...form, maxStudents: e.target.value })}
                    placeholder="Sin límite"
                  />
                </div>
                <div className="md:col-span-2 flex gap-2 justify-end pt-2">
                  <Button type="button" variant="outline" onClick={() => setCreating(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit">Crear curso</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-bg-subtle text-text-secondary text-left">
                <tr>
                  <th className="px-4 py-3 font-medium">Curso</th>
                  <th className="px-4 py-3 font-medium">Categoría</th>
                  <th className="px-4 py-3 font-medium">Formato</th>
                  <th className="px-4 py-3 font-medium text-center">Estudiantes</th>
                  <th className="px-4 py-3 font-medium text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-text-muted">
                      Cargando…
                    </td>
                  </tr>
                ) : courses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-text-muted">
                      No hay cursos. Crea el primero.
                    </td>
                  </tr>
                ) : (
                  courses.map((c) => (
                    <tr key={c.id} className="border-t border-border hover:bg-bg-subtle">
                      <td className="px-4 py-3">
                        <Link href={`/courses/${c.id}`} className="block group">
                          <p className="font-medium text-text-primary group-hover:text-primary-600">
                            {c.fullName}
                          </p>
                          <code className="text-xs text-text-muted font-mono">{c.shortName}</code>
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-text-secondary">{c.category.name}</td>
                      <td className="px-4 py-3">
                        <Badge variant="default">{c.format}</Badge>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant="primary">{c._count.enrollments}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <Link href={`/courses/${c.id}`}>
                            <Button variant="ghost" size="sm">
                              Ver
                            </Button>
                          </Link>
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onDelete(c.id, c.fullName)}
                              className="text-error hover:bg-error/10"
                            >
                              Eliminar
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
