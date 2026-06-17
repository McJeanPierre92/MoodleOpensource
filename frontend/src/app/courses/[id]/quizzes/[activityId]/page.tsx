'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface QuizConfig {
  id: string;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  gradingMethod: string;
  reviewOptions: any;
  _count?: { attempts: number };
}

interface Activity {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  quiz?: QuizConfig;
}

export default function QuizPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    timeLimitMinutes: '',
    maxAttempts: '1',
    gradingMethod: 'HIGHEST_GRADE',
  });

  const canManage = hasAnyPermission(['quiz.manage_questions']);
  const canAttempt = hasAnyPermission(['quiz.attempt']);

  const load = async () => {
    try {
      const a = await api.get<Activity>(`/activities/${activityId}`);
      setActivity(a);
      if (a.quiz) {
        setForm({
          timeLimitMinutes: a.quiz.timeLimitMinutes?.toString() || '',
          maxAttempts: a.quiz.maxAttempts.toString(),
          gradingMethod: a.quiz.gradingMethod,
        });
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

  const saveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body: any = {
        timeLimitMinutes: form.timeLimitMinutes ? parseInt(form.timeLimitMinutes, 10) : null,
        maxAttempts: parseInt(form.maxAttempts, 10),
        gradingMethod: form.gradingMethod,
      };
      if (activity?.quiz) {
        await api.post(`/activities/${activityId}/quiz`, body);
      }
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
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-error">Actividad no encontrada</p>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-[1600px] mx-auto">
        <Link href={`/courses/${id}`} className="text-sm text-primary-600 hover:underline">
          ← {activity.title}
        </Link>

        <div className="flex items-start gap-3">
          <span className="text-3xl">✓</span>
          <div>
            <h1 className="text-2xl font-bold text-text-primary">{activity.title}</h1>
            {activity.description && (
              <p className="text-text-muted mt-1">{activity.description}</p>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-error/10 border border-error/20 text-error rounded-md p-3 text-sm">
            {error}
          </div>
        )}

        {activity.quiz ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle>Configuración del quiz</CardTitle>
                {canManage && (
                  <Button variant="outline" size="sm" onClick={() => setEditing((e) => !e)}>
                    {editing ? 'Cancelar' : 'Editar'}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {!editing ? (
                <dl className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-text-muted uppercase tracking-wide">Tiempo límite</dt>
                    <dd className="font-medium text-text-primary mt-1">
                      {activity.quiz.timeLimitMinutes
                        ? `${activity.quiz.timeLimitMinutes} min`
                        : 'Sin límite'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-text-muted uppercase tracking-wide">Intentos máximos</dt>
                    <dd className="font-medium text-text-primary mt-1">{activity.quiz.maxAttempts}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-text-muted uppercase tracking-wide">Método de calificación</dt>
                    <dd className="font-medium text-text-primary mt-1 text-xs">
                      {activity.quiz.gradingMethod.replace('_', ' ')}
                    </dd>
                  </div>
                </dl>
              ) : (
                <form onSubmit={saveQuiz} className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Tiempo límite (minutos)
                      </label>
                      <Input
                        type="number"
                        min="1"
                        value={form.timeLimitMinutes}
                        onChange={(e) => setForm({ ...form, timeLimitMinutes: e.target.value })}
                        placeholder="Sin límite"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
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
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Calificación
                      </label>
                      <Select
                        value={form.gradingMethod}
                        onChange={(e) => setForm({ ...form, gradingMethod: e.target.value })}
                      >
                        <option value="HIGHEST_GRADE">Nota más alta</option>
                        <option value="AVERAGE_GRADE">Promedio</option>
                        <option value="FIRST_ATTEMPT">Primer intento</option>
                        <option value="LAST_ATTEMPT">Último intento</option>
                      </Select>
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button type="submit">Guardar</Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        ) : canManage ? (
          <Card>
            <CardContent className="text-center py-8">
              <p className="text-text-muted mb-3">Esta actividad no tiene configuración de quiz.</p>
              <Button onClick={() => setEditing(true)}>Configurar quiz</Button>
            </CardContent>
          </Card>
        ) : null}

        {canManage && activity.quiz && (
          <Link href={`/courses/${id}/quizzes/${activityId}/bank`}>
            <Card className="hover:border-primary-300 cursor-pointer">
              <CardContent className="py-6 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-text-primary">Banco de preguntas</p>
                  <p className="text-sm text-text-muted">
                    Crear y organizar las preguntas del quiz
                  </p>
                </div>
                <Button variant="outline">Gestionar banco →</Button>
              </CardContent>
            </Card>
          </Link>
        )}

        {canAttempt && activity.quiz && (
          <Link href={`/courses/${id}/quizzes/${activityId}/attempt`}>
            <Card className="hover:border-accent-300 cursor-pointer border-2 border-accent-200">
              <CardContent className="py-6 flex items-center justify-between bg-accent-50/50">
                <div>
                  <p className="font-semibold text-text-primary">Iniciar intento</p>
                  <p className="text-sm text-text-muted">
                    Responde las preguntas y obtén tu calificación al instante
                  </p>
                </div>
                <Button variant="primary" className="bg-accent-500 hover:bg-accent-600 text-white">
                  Comenzar →
                </Button>
              </CardContent>
            </Card>
          </Link>
        )}
      </div>
    </AppShell>
  );
}
