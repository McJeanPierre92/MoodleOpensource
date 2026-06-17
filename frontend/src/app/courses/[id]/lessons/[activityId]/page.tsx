'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface LessonConfig {
  id: string;
  allowRetake: boolean;
  maxAttempts: number;
  passingScore: number | null;
  showProgress: boolean;
  pages: LessonPage[];
  _count?: { pages: number };
}

interface LessonPage {
  id: string;
  title: string;
  content: string;
  pageType: 'CONTENT' | 'QUESTION';
  position: number;
  answers: { id: string; answerText: string; score: number; jumpToPageId: string | null }[];
}

interface Activity {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  lesson: LessonConfig | null;
}

export default function LessonPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<{
    allowRetake: boolean;
    maxAttempts: string;
    passingScore: string;
    showProgress: boolean;
  }>({
    allowRetake: true,
    maxAttempts: '1',
    passingScore: '',
    showProgress: true,
  });

  const canManage = hasAnyPermission(['content.edit']);
  const canAttempt = hasAnyPermission(['lesson.attempt']) || hasAnyPermission(['content.view']);

  const load = async () => {
    try {
      const a = await api.get<Activity>(`/activities/${activityId}`);
      // Cargar config de lección si existe
      try {
        const lesson = await api.get<LessonConfig>(`/activities/${activityId}/lesson`);
        setActivity({ ...a, lesson });
        if (lesson) {
          setForm({
            allowRetake: lesson.allowRetake,
            maxAttempts: lesson.maxAttempts.toString(),
            passingScore: lesson.passingScore?.toString() || '',
            showProgress: lesson.showProgress,
          });
        }
      } catch {
        setActivity({ ...a, lesson: null });
      }
      setLoading(false);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [activityId]);

  const createLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/activities/${activityId}/lesson`, {
        allowRetake: form.allowRetake,
        maxAttempts: parseInt(form.maxAttempts, 10),
        passingScore: form.passingScore ? parseInt(form.passingScore, 10) : null,
        showProgress: form.showProgress,
      });
      await load();
      setEditing(false);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const saveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch(`/activities/${activityId}/lesson`, {
        allowRetake: form.allowRetake,
        maxAttempts: parseInt(form.maxAttempts, 10),
        passingScore: form.passingScore ? parseInt(form.passingScore, 10) : null,
        showProgress: form.showProgress,
      });
      await load();
      setEditing(false);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="text-center py-12 text-text-muted">Cargando…</div>
      </AppShell>
    );
  }

  if (!activity) {
    return (
      <AppShell>
        <div className="text-center py-12 text-error">Actividad no encontrada</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-[1600px] mx-auto space-y-6">
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Link href={`/courses/${id}`} className="hover:text-primary-600">
            {activity.title}
          </Link>
          <span>/</span>
          <span>Lección</span>
        </div>

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-text-primary">{activity.title}</h1>
            {activity.description && (
              <p className="text-text-muted mt-1">{activity.description}</p>
            )}
          </div>
          {canManage && activity.lesson && (
            <Button variant="outline" size="sm" onClick={() => setEditing((e) => !e)}>
              {editing ? 'Cancelar' : 'Editar configuración'}
            </Button>
          )}
        </div>

        {error && (
          <div className="bg-error/10 text-error px-4 py-3 rounded-md text-sm">{error}</div>
        )}

        {/* Sin lección aún */}
        {!activity.lesson && !editing && canManage && (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-text-muted mb-4">Esta actividad aún no tiene una lección configurada.</p>
              <Button variant="primary" onClick={() => setEditing(true)}>
                Crear lección
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Form de creación/edición */}
        {editing && (
          <Card>
            <CardHeader>
              <CardTitle>Configuración de la lección</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={activity.lesson ? saveLesson : createLesson}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    Intentos máximos
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={form.maxAttempts}
                    onChange={(e) => setForm({ ...form, maxAttempts: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    Puntuación mínima para aprobar (opcional)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={form.passingScore}
                    onChange={(e) => setForm({ ...form, passingScore: e.target.value })}
                    placeholder="Sin mínimo"
                  />
                </div>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.allowRetake}
                    onChange={(e) => setForm({ ...form, allowRetake: e.target.checked })}
                    className="rounded"
                  />
                  <span className="text-sm text-text-primary">Permitir reintentos</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.showProgress}
                    onChange={(e) => setForm({ ...form, showProgress: e.target.checked })}
                    className="rounded"
                  />
                  <span className="text-sm text-text-primary">Mostrar barra de progreso</span>
                </label>

                <div className="flex gap-2 pt-2">
                  <Button type="submit" variant="primary">
                    Guardar
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                    Cancelar
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Resumen de la lección */}
        {activity.lesson && !editing && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Configuración</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-text-muted">Intentos máximos:</span>
                  <Badge variant="primary">{activity.lesson.maxAttempts}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Permite reintentos:</span>
                  <Badge variant={activity.lesson.allowRetake ? 'success' : 'default'}>
                    {activity.lesson.allowRetake ? 'Sí' : 'No'}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Puntuación mínima:</span>
                  <Badge variant="info">
                    {activity.lesson.passingScore ?? 'Sin mínimo'}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Páginas:</span>
                  <Badge variant="primary">{activity.lesson.pages?.length || 0}</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Páginas de la lección</CardTitle>
                {canManage && (
                  <Link href={`/courses/${id}/lessons/${activityId}/edit`}>
                    <Button variant="outline" size="sm">
                      Editar páginas →
                    </Button>
                  </Link>
                )}
              </CardHeader>
              <CardContent>
                {activity.lesson.pages.length === 0 ? (
                  <p className="text-text-muted text-sm py-4 text-center">
                    Aún no hay páginas. Haz clic en "Editar páginas" para crear la primera.
                  </p>
                ) : (
                  <ol className="space-y-2 list-decimal list-inside">
                    {activity.lesson.pages.map((p) => (
                      <li key={p.id} className="text-text-primary">
                        <span className="font-medium">{p.title}</span>
                        {p.pageType === 'QUESTION' && (
                          <Badge variant="info" className="ml-2">
                            Pregunta ({p.answers.length} respuestas)
                          </Badge>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>

            {canAttempt && activity.lesson.pages.length > 0 && (
              <Link href={`/courses/${id}/lessons/${activityId}/view`}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="py-6 flex items-center justify-between bg-accent-50/50">
                    <div>
                      <p className="font-semibold text-text-primary">Iniciar lección</p>
                      <p className="text-sm text-text-muted">
                        Avanza por las páginas y responde las preguntas
                      </p>
                    </div>
                    <Button variant="primary" className="bg-accent-500 hover:bg-accent-600 text-white">
                      Comenzar →
                    </Button>
                  </CardContent>
                </Card>
              </Link>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
