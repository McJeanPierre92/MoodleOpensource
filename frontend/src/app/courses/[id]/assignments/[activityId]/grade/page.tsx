'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';

interface Activity {
  id: string;
  courseId: string;
  title: string;
  assignment?: { id: string; maxGrade: number };
}

interface Submission {
  id: string;
  status: string;
  contentText: string | null;
  submittedAt: string | null;
  grade: number | null;
  feedback: string | null;
  user: { id: string; firstName: string; lastName: string; email: string };
  files: Array<{ fileId: string; file?: { originalName: string; sizeBytes: number } }>;
  grader?: { id: string; firstName: string; lastName: string } | null;
}

export default function GradeSubmissionsPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [grading, setGrading] = useState<string | null>(null);
  const [gradeForm, setGradeForm] = useState<{ grade: string; feedback: string }>({
    grade: '',
    feedback: '',
  });

  const load = async () => {
    try {
      const a = await api.get<Activity>(`/activities/${activityId}`);
      setActivity(a);
      if (a.assignment) {
        const subs = await api.get<Submission[]>(`/assignments/${a.assignment.id}/submissions`);
        setSubmissions(subs);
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

  const startGrading = (s: Submission) => {
    setGrading(s.id);
    setGradeForm({ grade: String(s.grade ?? ''), feedback: s.feedback ?? '' });
  };

  const submitGrade = async (s: Submission) => {
    if (!activity?.assignment) return;
    const grade = parseFloat(gradeForm.grade);
    if (isNaN(grade) || grade < 0 || grade > activity.assignment.maxGrade) {
      setError(`La nota debe estar entre 0 y ${activity.assignment.maxGrade}`);
      return;
    }
    try {
      await api.patch(`/submissions/${s.id}/grade`, {
        grade,
        feedback: gradeForm.feedback || undefined,
      });
      setGrading(null);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const returnSubmission = async (s: Submission) => {
    if (!confirm('¿Devolver esta entrega para corrección?')) return;
    try {
      await api.post(`/submissions/${s.id}/return`);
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
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const graded = submissions.filter((s) => s.grade !== null).length;
  const pending = submissions.length - graded;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <Link href={`/courses/${id}/assignments/${activityId}`} className="text-sm text-primary-600 hover:underline">
            ← {activity.title}
          </Link>
        </div>

        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Entregas de los estudiantes</h1>
            <p className="text-text-muted text-sm mt-1">
              {submissions.length} entregas · {pending} pendientes · {graded} calificadas
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-error/10 border border-error/20 text-error rounded-md p-3 text-sm">
            {error}
          </div>
        )}

        {submissions.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12 text-text-muted">
              Aún no hay entregas.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {submissions.map((s) => {
              const statusVariant = s.grade !== null ? 'success' : s.status === 'SUBMITTED' ? 'info' : 'default';
              return (
                <Card key={s.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <CardTitle>
                          {s.user.firstName} {s.user.lastName}
                        </CardTitle>
                        <p className="text-xs text-text-muted mt-0.5">{s.user.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={statusVariant as any}>{s.status}</Badge>
                        {s.grade !== null && (
                          <Badge variant="primary">Nota: {s.grade}</Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {s.submittedAt && (
                      <p className="text-sm text-text-muted mb-3">
                        Enviado: {new Date(s.submittedAt).toLocaleString()}
                      </p>
                    )}

                    {s.contentText && (
                      <div className="mb-3">
                        <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-1">
                          Texto entregado
                        </p>
                        <pre className="p-3 bg-bg-subtle rounded text-sm whitespace-pre-wrap text-text-primary">
                          {s.contentText}
                        </pre>
                      </div>
                    )}

                    {s.files.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-1">
                          Archivos ({s.files.length})
                        </p>
                        <ul className="space-y-1">
                          {s.files.map((f) => (
                            <li
                              key={f.fileId}
                              className="flex items-center gap-2 p-2 bg-bg-subtle rounded text-sm"
                            >
                              <span>📎</span>
                              <span className="flex-1 truncate">
                                {f.file?.originalName || f.fileId}
                              </span>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={async () => {
                                  const r = await api.get<{ url: string }>(`/files/${f.fileId}/download`);
                                  window.open(r.url, '_blank');
                                }}
                              >
                                Ver
                              </Button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {grading === s.id ? (
                      <div className="border-t border-border pt-3 mt-3 space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1">
                              Calificación (0 - {activity.assignment?.maxGrade})
                            </label>
                            <Input
                              type="number"
                              step="0.1"
                              value={gradeForm.grade}
                              onChange={(e) => setGradeForm({ ...gradeForm, grade: e.target.value })}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-text-secondary mb-1">
                            Retroalimentación
                          </label>
                          <Textarea
                            value={gradeForm.feedback}
                            onChange={(e) => setGradeForm({ ...gradeForm, feedback: e.target.value })}
                            rows={3}
                            placeholder="Comentarios para el estudiante…"
                          />
                        </div>
                        <div className="flex gap-2 justify-end">
                          <Button variant="outline" size="sm" onClick={() => setGrading(null)}>
                            Cancelar
                          </Button>
                          <Button size="sm" onClick={() => submitGrade(s)}>
                            Guardar calificación
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="border-t border-border pt-3 mt-3 flex gap-2 justify-end">
                        {s.grade === null && s.status === 'SUBMITTED' && (
                          <Button variant="outline" size="sm" onClick={() => returnSubmission(s)}>
                            Devolver para corrección
                          </Button>
                        )}
                        <Button size="sm" onClick={() => startGrading(s)}>
                          {s.grade !== null ? 'Editar nota' : 'Calificar'}
                        </Button>
                      </div>
                    )}

                    {s.feedback && grading !== s.id && (
                      <div className="mt-3 p-3 bg-info/10 border border-info/20 rounded text-sm">
                        <p className="text-xs font-medium text-info uppercase tracking-wide mb-1">
                          Retroalimentación enviada
                        </p>
                        <p className="text-text-primary whitespace-pre-wrap">{s.feedback}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
