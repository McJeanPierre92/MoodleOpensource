'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';

interface Page {
  id: string;
  title: string;
  content: string;
  pageType: 'CONTENT' | 'QUESTION';
  position: number;
  answers: { id: string; answerText: string; score: number; jumpToPageId: string | null }[];
}

interface Lesson {
  id: string;
  showProgress: boolean;
  pages: Page[];
  activity: { title: string; courseId: string };
}

export default function LessonViewPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const router = useRouter();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [currentPageId, setCurrentPageId] = useState<string | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [feedback, setFeedback] = useState<{ correct: boolean; message: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [score, setScore] = useState<number>(0);
  const [visited, setVisited] = useState<string[]>([]);

  useEffect(() => {
    const init = async () => {
      try {
        const l = await api.get<Lesson>(`/activities/${activityId}/lesson`);
        setLesson(l);
        if (l.pages.length === 0) {
          setError('Esta lección no tiene páginas');
          setLoading(false);
          return;
        }
        // Iniciar intento
        const attempt = await api.post<{ id: string }>(`/lessons/${l.id}/start`, {});
        setAttemptId(attempt.id);
        setCurrentPageId(l.pages[0].id);
        setVisited([l.pages[0].id]);
        setLoading(false);
      } catch (e) {
        if (e instanceof ApiError) {
          const b = e.body as { message?: string } | null;
          setError(b?.message || e.message);
        }
        setLoading(false);
      }
    };
    init();
  }, [activityId]);

  const submitAnswer = async () => {
    if (!currentPageId || !lesson) return;
    try {
      const result = await api.post<{
        correct: boolean;
        score: number;
        feedback: string | null;
        nextPageId: string | null;
        lessonComplete: boolean;
      }>(`/lessons/${lesson.id}/pages/${currentPageId}/answer`, {
        answer: userAnswer,
      });

      setFeedback({ correct: result.correct, message: result.feedback });
      setScore((s) => s + result.score);

      if (result.lessonComplete) {
        setTimeout(() => {
          setCompleted(true);
        }, 1500);
      } else if (result.nextPageId) {
        setTimeout(() => {
          setCurrentPageId(result.nextPageId);
          setVisited((v) => [...v, result.nextPageId!]);
          setUserAnswer('');
          setFeedback(null);
        }, 2000);
      }
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const skipContentPage = () => {
    if (!lesson) return;
    const idx = lesson.pages.findIndex((p) => p.id === currentPageId);
    const next = lesson.pages[idx + 1];
    if (next) {
      setCurrentPageId(next.id);
      setVisited((v) => [...v, next.id]);
      setUserAnswer('');
      setFeedback(null);
    } else {
      setCompleted(true);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="text-center py-12 text-text-muted">Cargando lección…</div>
      </AppShell>
    );
  }

  if (error || !lesson || !currentPageId) {
    return (
      <AppShell>
        <div className="max-w-2xl mx-auto text-center py-12">
          <p className="text-error mb-4">{error || 'No se pudo cargar la lección'}</p>
          <Button variant="outline" onClick={() => router.push(`/courses/${id}`)}>
            Volver al curso
          </Button>
        </div>
      </AppShell>
    );
  }

  if (completed) {
    return (
      <AppShell>
        <div className="max-w-2xl mx-auto">
          <Card>
            <CardContent className="py-12 text-center space-y-4">
              <div className="text-6xl">🎓</div>
              <h2 className="text-2xl font-bold text-text-primary">¡Lección completada!</h2>
              <p className="text-text-muted">Has terminado todas las páginas de la lección.</p>
              <div className="text-3xl font-bold text-primary-600">{score} puntos</div>
              <Button
                variant="primary"
                onClick={() => router.push(`/courses/${id}`)}
                className="mt-4"
              >
                Volver al curso
              </Button>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  const currentPage = lesson.pages.find((p) => p.id === currentPageId)!;
  const pageIdx = lesson.pages.findIndex((p) => p.id === currentPageId);
  const progressPct = Math.round(((pageIdx + 1) / lesson.pages.length) * 100);

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{lesson.activity.title}</h1>
          {lesson.showProgress && (
            <div className="mt-3">
              <div className="flex justify-between text-xs text-text-muted mb-1">
                <span>
                  Página {pageIdx + 1} de {lesson.pages.length}
                </span>
                <span>{progressPct}%</span>
              </div>
              <div className="h-2 bg-bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-500 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{currentPage.title}</CardTitle>
              <Badge variant={currentPage.pageType === 'QUESTION' ? 'info' : 'default'}>
                {currentPage.pageType === 'QUESTION' ? 'Pregunta' : 'Lectura'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-text-primary whitespace-pre-wrap leading-relaxed">
              {currentPage.content}
            </p>

            {/* Pregunta: input + botón responder */}
            {currentPage.pageType === 'QUESTION' && !feedback && (
              <div className="space-y-3 pt-3 border-t">
                <label className="block text-sm font-medium text-text-primary">
                  Tu respuesta
                </label>
                <Input
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  placeholder="Escribe tu respuesta…"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && userAnswer) submitAnswer();
                  }}
                />
                <Button
                  variant="primary"
                  onClick={submitAnswer}
                  disabled={!userAnswer.trim()}
                >
                  Responder
                </Button>
              </div>
            )}

            {/* Feedback de respuesta */}
            {feedback && (
              <div
                className={`px-4 py-3 rounded-md ${
                  feedback.correct ? 'bg-success/10 text-success' : 'bg-error/10 text-error'
                }`}
              >
                <p className="font-semibold">
                  {feedback.correct ? '✓ Correcto' : '✗ Incorrecto'}
                </p>
                {feedback.message && <p className="text-sm mt-1">{feedback.message}</p>}
                <p className="text-xs mt-2 opacity-75">Avanzando automáticamente…</p>
              </div>
            )}

            {/* Contenido: botón continuar */}
            {currentPage.pageType === 'CONTENT' && (
              <div className="pt-3 border-t">
                <Button variant="primary" onClick={skipContentPage}>
                  Continuar →
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-text-muted">
          Páginas visitadas: {visited.length} / {lesson.pages.length} ·{' '}
          Puntos acumulados: {score}
        </p>
      </div>
    </AppShell>
  );
}
