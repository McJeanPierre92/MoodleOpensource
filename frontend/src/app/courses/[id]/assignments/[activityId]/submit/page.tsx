'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { 
  FileText, ArrowLeft, Upload, Paperclip, 
  CheckCircle, MessageSquare, AlertCircle, Clock, Trash2 
} from 'lucide-react';

const FileUploader = dynamic(
  () => import('@/components/ui/file-uploader').then((m) => m.FileUploader),
  { ssr: false },
);

interface Activity {
  id: string;
  courseId: string;
  title: string;
  assignment?: {
    id: string;
    submissionTypes: string[];
    maxFiles: number;
    maxFileSizeMb: number;
  };
}

interface MySubmission {
  id: string;
  status: string;
  contentText: string | null;
  submittedAt: string | null;
  grade: number | null;
  feedback: string | null;
  files: Array<{
    fileId: string;
    file?: { originalName: string; sizeBytes: number };
  }>;
}

export default function SubmitAssignmentPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const router = useRouter();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [submission, setSubmission] = useState<MySubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [contentText, setContentText] = useState('');
  const [fileIds, setFileIds] = useState<string[]>([]);

  const load = async () => {
    try {
      const a = await api.get<Activity>(`/activities/${activityId}`);
      setActivity(a);

      if (a.assignment) {
        const sub = await api
          .get<MySubmission>(`/assignments/${a.assignment.id}/my-submission`)
          .catch(() => null);
        setSubmission(sub);
        if (sub?.contentText) setContentText(sub.contentText);
        if (sub?.files) setFileIds(sub.files.map((f) => f.fileId));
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

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activity?.assignment) return;
    setError(null);
    setSubmitting(true);
    try {
      await api.post(`/assignments/${activity.assignment.id}/submit`, {
        contentText: contentText || undefined,
        fileIds: fileIds.length > 0 ? fileIds : undefined,
      });
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      } else {
        setError(e instanceof Error ? e.message : 'Error');
      }
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center py-20 gap-3 animate-fade-in">
          <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
          <p className="text-text-muted text-sm font-semibold">Cargando entrega de tarea…</p>
        </div>
      </AppShell>
    );
  }

  if (!activity?.assignment) {
    return (
      <AppShell>
        <Card className="max-w-md mx-auto mt-12 shadow-sm">
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-error font-semibold">Tarea no configurada.</p>
            <Link href={`/courses/${id}`}>
              <Button variant="outline" size="sm">← Volver al curso</Button>
            </Link>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const types = activity.assignment.submissionTypes as string[];
  const allowText = types.includes('text') || types.includes('both');
  const allowFile = types.includes('file') || types.includes('both');

  const statusColors: Record<string, 'success' | 'info' | 'default'> = {
    GRADED: 'success',
    SUBMITTED: 'info',
    DRAFT: 'default'
  };
  const statusColor = submission ? (statusColors[submission.status] || 'default') : 'default';

  return (
    <AppShell>
      <div className="space-y-6 max-w-[800px] mx-auto">
        {/* Navigation Breadcrumb */}
        <div className="animate-fade-in-up">
          <Link href={`/courses/${id}`} className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1">
            ← Volver al Curso
          </Link>
        </div>

        {/* Title and Detail Banner */}
        <div className="animate-fade-in-up">
          <div className="flex items-center gap-2 text-xs font-bold text-text-muted mb-1 uppercase tracking-wider">
            <FileText size={12} className="text-accent-500" />
            <span>Entrega de Actividad</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight">
            {activity.title}
          </h1>
        </div>

        {/* Current Submission status */}
        {submission && (
          <Card className="animate-fade-in-up shadow-sm border-border">
            <CardHeader className="border-b border-border/60 pb-3.5 bg-bg-subtle/25 p-5">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-black text-text-primary">Tu Entrega Actual</CardTitle>
                <Badge variant={statusColor} className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 border-none">
                  {submission.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-5 space-y-4 text-xs font-semibold text-text-secondary">
              {submission.submittedAt && (
                <div className="flex items-center gap-2">
                  <Clock size={14} className="text-text-muted" />
                  <span>Enviado el: <span className="text-text-primary">{new Date(submission.submittedAt).toLocaleString()}</span></span>
                </div>
              )}
              {submission.grade !== null && (
                <div className="flex items-center gap-2 pt-3 border-t border-border/55">
                  <CheckCircle size={14} className="text-success" />
                  <span>Calificación Final: <span className="text-lg font-black text-success">{submission.grade} / 10.0</span></span>
                </div>
              )}
              {submission.feedback && (
                <div className="space-y-1.5 pt-3 border-t border-border/55">
                  <p className="flex items-center gap-1 text-text-muted">
                    <MessageSquare size={14} />
                    <span>Retroalimentación del Docente</span>
                  </p>
                  <p className="mt-1.5 p-3.5 bg-bg-subtle rounded-xl text-text-primary font-medium leading-relaxed whitespace-pre-wrap border border-border/50">
                    {submission.feedback}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {error && (
          <div className="bg-error/5 border border-error/20 text-error rounded-xl p-4 font-semibold text-sm animate-fade-in flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Submit Form */}
        <form onSubmit={onSubmit} className="space-y-5">
          {allowText && (
            <Card className="shadow-sm border-border animate-fade-in-up">
              <CardHeader className="pb-3 border-b border-border/55 bg-bg-subtle/10 p-5">
                <CardTitle className="text-sm font-black text-text-primary">Texto en Línea</CardTitle>
              </CardHeader>
              <CardContent className="p-5">
                <Textarea
                  value={contentText}
                  onChange={(e) => setContentText(e.target.value)}
                  placeholder="Redacta o pega tu respuesta para esta entrega aquí..."
                  rows={8}
                  className="rounded-xl text-xs font-medium leading-relaxed p-3.5"
                />
              </CardContent>
            </Card>
          )}

          {allowFile && (
            <Card className="shadow-sm border-border animate-fade-in-up">
              <CardHeader className="pb-3 border-b border-border/55 bg-bg-subtle/10 p-5">
                <CardTitle className="text-sm font-black text-text-primary">
                  Archivos Adjuntos ({fileIds.length} de {activity.assignment.maxFiles})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                <div className="border border-dashed border-border hover:border-primary-400 rounded-2xl p-4 bg-bg-subtle/25 transition-all">
                  <FileUploader
                    bucket="lms-submissions"
                    onUploaded={(f) => setFileIds((prev) => [...prev, f.fileId])}
                    maxSizeMb={activity.assignment.maxFileSizeMb}
                  />
                </div>
                
                {fileIds.length > 0 && (
                  <ul className="space-y-2">
                    {fileIds.map((id, i) => (
                      <li
                        key={id}
                        className="flex items-center justify-between gap-3 p-3 bg-bg-subtle/85 border border-border/80 rounded-xl text-xs font-bold font-mono"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <Paperclip size={14} className="text-text-muted" />
                          <span className="truncate text-text-primary">{id}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFileIds((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-error hover:bg-error/10 p-1.5 rounded-lg transition-colors"
                          title="Eliminar archivo"
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          <div className="flex gap-3 justify-end pt-2 animate-fade-in-up">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => router.push(`/courses/${id}`)}
              className="rounded-xl font-bold text-xs px-5 shadow-sm"
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              loading={submitting} 
              disabled={!allowText && fileIds.length === 0}
              className="rounded-xl font-bold text-xs px-6 shadow-md bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 border-none"
            >
              {submission ? 'Actualizar Entrega' : 'Enviar Entrega'}
            </Button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
