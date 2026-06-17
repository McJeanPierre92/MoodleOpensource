'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface AssignmentConfig {
  id: string;
  dueDate: string;
  cutOffDate: string | null;
  allowLateSubmissions: boolean;
  maxGrade: number;
  submissionTypes: string[];
  maxFiles: number;
  maxFileSizeMb: number;
  rubric: any;
  instructions: string | null;
}

interface Activity {
  id: string;
  courseId: string;
  sectionId: string;
  type: string;
  title: string;
  description: string | null;
  assignment?: AssignmentConfig;
}

export default function AssignmentPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const router = useRouter();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    dueDate: '',
    cutOffDate: '',
    allowLateSubmissions: true,
    maxGrade: '10',
    submissionTypes: 'file,text' as string,
    maxFiles: '5',
    maxFileSizeMb: '50',
    instructions: '',
  });

  const canManage = hasAnyPermission(['assignment.grade']);
  const canSubmit = hasAnyPermission(['assignment.submit']);

  const load = async () => {
    try {
      const a = await api.get<Activity>(`/activities/${activityId}`);
      setActivity(a);
      if (a.assignment) {
        setForm({
          dueDate: a.assignment.dueDate.slice(0, 16),
          cutOffDate: a.assignment.cutOffDate?.slice(0, 16) || '',
          allowLateSubmissions: a.assignment.allowLateSubmissions,
          maxGrade: String(a.assignment.maxGrade),
          submissionTypes: (a.assignment.submissionTypes as string[]).join(','),
          maxFiles: String(a.assignment.maxFiles),
          maxFileSizeMb: String(a.assignment.maxFileSizeMb),
          instructions: a.assignment.instructions || '',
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

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body = {
        dueDate: new Date(form.dueDate).toISOString(),
        cutOffDate: form.cutOffDate ? new Date(form.cutOffDate).toISOString() : undefined,
        allowLateSubmissions: form.allowLateSubmissions,
        maxGrade: parseFloat(form.maxGrade),
        submissionTypes: form.submissionTypes.split(',').map((s) => s.trim()).filter(Boolean),
        maxFiles: parseInt(form.maxFiles, 10),
        maxFileSizeMb: parseInt(form.maxFileSizeMb, 10),
        instructions: form.instructions || undefined,
      };

      if (activity?.assignment) {
        await api.patch(`/activities/${activityId}/assignment`, body);
      } else {
        await api.post(`/activities/${activityId}/assignment`, body);
      }
      setCreating(false);
      await load();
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

  if (error || !activity) {
    return (
      <AppShell>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-error">{error || 'Actividad no encontrada'}</p>
            <Link href={`/courses/${id}`} className="text-primary-600 hover:underline mt-3 inline-block">
              ← Volver al curso
            </Link>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-[1600px] mx-auto">
        <div>
          <Link href={`/courses/${id}`} className="text-sm text-primary-600 hover:underline">
            ← {activity.title}
          </Link>
        </div>

        <div className="flex items-start gap-3">
          <span className="text-3xl">📝</span>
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

        {activity.assignment ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle>Configuración de la tarea</CardTitle>
                {canManage && (
                  <Button variant="outline" size="sm" onClick={() => setCreating((c) => !c)}>
                    {creating ? 'Cancelar' : 'Editar'}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {!creating ? (
                <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-text-muted text-xs uppercase tracking-wide">Fecha de entrega</dt>
                    <dd className="font-medium text-text-primary mt-1">
                      {new Date(activity.assignment.dueDate).toLocaleString()}
                    </dd>
                  </div>
                  {activity.assignment.cutOffDate && (
                    <div>
                      <dt className="text-text-muted text-xs uppercase tracking-wide">Fecha límite con penalización</dt>
                      <dd className="font-medium text-text-primary mt-1">
                        {new Date(activity.assignment.cutOffDate).toLocaleString()}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-text-muted text-xs uppercase tracking-wide">Calificación máxima</dt>
                    <dd className="font-medium text-text-primary mt-1">
                      {activity.assignment.maxGrade}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted text-xs uppercase tracking-wide">Tipos de entrega</dt>
                    <dd className="mt-1 flex gap-1 flex-wrap">
                      {(activity.assignment.submissionTypes as string[]).map((t) => (
                        <Badge key={t} variant="info">{t}</Badge>
                      ))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted text-xs uppercase tracking-wide">Archivos máximos</dt>
                    <dd className="font-medium text-text-primary mt-1">{activity.assignment.maxFiles}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted text-xs uppercase tracking-wide">Tamaño máx. por archivo</dt>
                    <dd className="font-medium text-text-primary mt-1">{activity.assignment.maxFileSizeMb} MB</dd>
                  </div>
                  <div className="md:col-span-2">
                    <dt className="text-text-muted text-xs uppercase tracking-wide">Entregas tardías</dt>
                    <dd className="mt-1">
                      <Badge variant={activity.assignment.allowLateSubmissions ? 'success' : 'default'}>
                        {activity.assignment.allowLateSubmissions ? 'Permitidas' : 'No permitidas'}
                      </Badge>
                    </dd>
                  </div>
                  {activity.assignment.instructions && (
                    <div className="md:col-span-2">
                      <dt className="text-text-muted text-xs uppercase tracking-wide">Instrucciones</dt>
                      <dd className="font-medium text-text-primary mt-1 whitespace-pre-wrap">
                        {activity.assignment.instructions}
                      </dd>
                    </div>
                  )}
                </dl>
              ) : (
                <form onSubmit={saveConfig} className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Fecha de entrega *
                      </label>
                      <Input
                        type="datetime-local"
                        required
                        value={form.dueDate}
                        onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Fecha límite (cutOff)
                      </label>
                      <Input
                        type="datetime-local"
                        value={form.cutOffDate}
                        onChange={(e) => setForm({ ...form, cutOffDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Calificación máxima
                      </label>
                      <Input
                        type="number"
                        step="0.1"
                        value={form.maxGrade}
                        onChange={(e) => setForm({ ...form, maxGrade: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Tipos de entrega (csv)
                      </label>
                      <Input
                        value={form.submissionTypes}
                        onChange={(e) => setForm({ ...form, submissionTypes: e.target.value })}
                        placeholder="file,text"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Archivos máximos
                      </label>
                      <Input
                        type="number"
                        value={form.maxFiles}
                        onChange={(e) => setForm({ ...form, maxFiles: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Tamaño máx. MB
                      </label>
                      <Input
                        type="number"
                        value={form.maxFileSizeMb}
                        onChange={(e) => setForm({ ...form, maxFileSizeMb: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      Instrucciones
                    </label>
                    <Textarea
                      value={form.instructions}
                      onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                      rows={4}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.allowLateSubmissions}
                      onChange={(e) => setForm({ ...form, allowLateSubmissions: e.target.checked })}
                    />
                    Permitir entregas tardías
                  </label>
                  <div className="flex gap-2 justify-end">
                    <Button type="button" variant="outline" onClick={() => setCreating(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit">Guardar configuración</Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        ) : canManage ? (
          <Card>
            <CardContent className="text-center py-8">
              <p className="text-text-muted mb-3">Esta actividad no tiene configuración de tarea.</p>
              <Button onClick={() => setCreating(true)}>Configurar tarea</Button>
            </CardContent>
          </Card>
        ) : null}

        {canSubmit && activity.assignment && (
          <Link href={`/courses/${id}/assignments/${activityId}/submit`}>
            <Card className="hover:border-primary-300 cursor-pointer">
              <CardContent className="py-6 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-text-primary">Entregar tarea</p>
                  <p className="text-sm text-text-muted">
                    Sube tu entrega o envía tu respuesta en línea
                  </p>
                </div>
                <Button>Ir a entregar →</Button>
              </CardContent>
            </Card>
          </Link>
        )}

        {canManage && activity.assignment && (
          <Link href={`/courses/${id}/assignments/${activityId}/grade`}>
            <Card className="hover:border-primary-300 cursor-pointer">
              <CardContent className="py-6 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-text-primary">Ver entregas y calificar</p>
                  <p className="text-sm text-text-muted">
                    Revisa las entregas de los estudiantes y asigna calificaciones
                  </p>
                </div>
                <Button variant="outline">Calificar →</Button>
              </CardContent>
            </Card>
          </Link>
        )}
      </div>
    </AppShell>
  );
}
