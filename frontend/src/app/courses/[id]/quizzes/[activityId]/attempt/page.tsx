'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Textarea } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';
import { 
  GraduationCap, Clock, Award, CheckCircle2, ArrowRight,
  HelpCircle, ClipboardList, ChevronRight, AlertCircle
} from 'lucide-react';

interface Activity {
  id: string;
  title: string;
  quiz?: { id: string; timeLimitMinutes: number | null };
}

interface CurrentQuestion {
  quizQuestionId: string;
  points: number | null;
  question: {
    id: string;
    type: string;
    questionText: string;
    options: Array<{ id: string; text: string; isCorrect?: boolean }>;
  };
}

interface Attempt {
  id: string;
  status: string;
  totalScore: number | null;
  startedAt: string;
}

export default function QuizAttemptPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const router = useRouter();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [currentQ, setCurrentQ] = useState<CurrentQuestion | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [answer, setAnswer] = useState<any>({});
  const [showResults, setShowResults] = useState<{ score: number; status: string } | null>(null);

  const load = async () => {
    try {
      const a = await api.get<Activity>(`/activities/${activityId}`);
      setActivity(a);
      setLoading(false);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [activityId]);

  // Temporizador
  useEffect(() => {
    if (!attempt || !activity?.quiz?.timeLimitMinutes || showResults) return;
    const start = new Date(attempt.startedAt).getTime();
    const limit = activity.quiz.timeLimitMinutes * 60 * 1000;
    const tick = () => {
      const elapsed = Date.now() - start;
      const remaining = Math.max(0, limit - elapsed);
      setTimeLeft(Math.floor(remaining / 1000));
      if (remaining === 0) {
        finish();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [attempt, activity, showResults]);

  const start = async () => {
    if (!activity?.quiz) return;
    try {
      const att = await api.post<Attempt>(`/quizzes/${activity.quiz.id}/start-attempt`);
      setAttempt(att);
      await loadCurrent(att.id);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const loadCurrent = async (attemptId: string) => {
    try {
      const q = await api.get<CurrentQuestion | null>(`/attempts/${attemptId}/current-question`);
      setCurrentQ(q);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const submitAnswer = async () => {
    if (!attempt || !currentQ) return;
    setSubmitting(true);
    try {
      await api.post(`/attempts/${attempt.id}/answer`, {
        questionId: currentQ.question.id,
        responseData: answer,
      });
      setAnswer({});
      await loadCurrent(attempt.id);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
    setSubmitting(false);
  };

  const finish = async () => {
    if (!attempt || showResults) return;
    setSubmitting(true);
    try {
      const result = await api.post<Attempt>(`/attempts/${attempt.id}/finish`);
      setShowResults({ score: result.totalScore ?? 0, status: result.status });
      setAttempt(result);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
    setSubmitting(false);
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center py-20 gap-3 animate-fade-in">
          <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
          <p className="text-text-muted text-sm font-semibold">Cargando cuestionario…</p>
        </div>
      </AppShell>
    );
  }

  // RESULT SCREEN
  if (showResults) {
    const grade = showResults.score;
    const percent = Math.min(100, Math.max(0, grade * 10)); // Scale to 100%
    const radius = 60;
    const stroke = 8;
    const normalizedRadius = radius - stroke * 2;
    const circumference = normalizedRadius * 2 * Math.PI;
    const strokeDashoffset = circumference - (percent / 100) * circumference;

    const isPass = grade >= 7.0;

    return (
      <AppShell>
        <div className="max-w-xl mx-auto space-y-6 animate-fade-in-up">
          <Link href={`/courses/${id}/quizzes/${activityId}`} className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline">
            ← Volver a Cuestionarios
          </Link>
          
          <Card className="border-border shadow-lg overflow-hidden text-center">
            <div className={`h-2 bg-gradient-to-r ${isPass ? 'from-success to-emerald-500' : 'from-error to-red-500'}`} />
            <CardContent className="py-12 px-6 space-y-6">
              <div className="text-5xl animate-bounce">🎉</div>
              <div className="space-y-1">
                <h1 className="text-2xl font-black text-text-primary">¡Cuestionario Completado!</h1>
                <p className="text-text-muted text-xs font-medium">Tus respuestas han sido evaluadas con éxito.</p>
              </div>

              {/* Gauge */}
              <div className="flex flex-col items-center gap-3">
                <div className="relative" style={{ width: radius * 2, height: radius * 2 }}>
                  <svg className="rotate-[-90deg]" width={radius * 2} height={radius * 2}>
                    <circle
                      className={isPass ? 'stroke-success/20' : 'stroke-error/20'}
                      fill="transparent"
                      strokeWidth={stroke}
                      r={normalizedRadius}
                      cx={radius}
                      cy={radius}
                    />
                    <circle
                      className={`${isPass ? 'stroke-success' : 'stroke-error'} transition-all duration-500`}
                      fill="transparent"
                      strokeWidth={stroke}
                      strokeDasharray={circumference + ' ' + circumference}
                      style={{ strokeDashoffset }}
                      r={normalizedRadius}
                      cx={radius}
                      cy={radius}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-black text-text-primary leading-none">
                      {grade.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-text-muted font-bold mt-1">/ 10.0</span>
                  </div>
                </div>
                
                <Badge variant={isPass ? 'success' : 'error'} className="text-[10px] font-black uppercase tracking-widest px-3 py-1 mt-2">
                  {isPass ? 'Aprobado' : 'Reprobado'} · {showResults.status}
                </Badge>
              </div>

              <div className="flex gap-3 justify-center pt-4 border-t border-border/50 max-w-sm mx-auto">
                <Button variant="outline" onClick={() => router.push(`/courses/${id}`)} className="rounded-xl font-bold text-xs py-2.5 shadow-sm">
                  Volver al curso
                </Button>
                <Button onClick={() => router.push(`/courses/${id}/quizzes/${activityId}`)} className="rounded-xl font-bold text-xs py-2.5 shadow-md bg-gradient-to-r from-primary-600 to-indigo-600 border-none">
                  Ver detalles
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  // READY TO START SCREEN
  if (!attempt) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto space-y-6 animate-fade-in-up">
          <Link href={`/courses/${id}/quizzes/${activityId}`} className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline">
            ← Volver
          </Link>
          
          {error && (
            <div className="bg-error/5 border border-error/25 text-error rounded-xl p-4 font-semibold text-sm animate-fade-in flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <Card className="border-border shadow-md text-center">
            <div className="h-1.5 bg-primary-500" />
            <CardContent className="py-12 px-6 space-y-6">
              <div className="w-14 h-14 rounded-full bg-primary-500/10 text-primary-600 flex items-center justify-center mx-auto shadow-sm">
                <ClipboardList size={26} />
              </div>
              <div className="space-y-1">
                <h1 className="text-2xl font-black text-text-primary">¿Comenzar Cuestionario?</h1>
                <p className="text-text-muted text-xs font-medium">Confirma que estás listo para iniciar tu intento.</p>
              </div>

              <div className="p-4 bg-bg-subtle/80 border border-border rounded-2xl max-w-sm mx-auto text-xs font-semibold text-text-secondary space-y-2.5">
                <div className="flex justify-between items-center pb-1.5 border-b border-border/50">
                  <span>Límite de tiempo:</span>
                  <Badge variant="primary" className="text-[10px] font-bold">
                    {activity?.quiz?.timeLimitMinutes
                      ? `${activity.quiz.timeLimitMinutes} minutos`
                      : 'Sin límite'}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span>Nota de Aprobación:</span>
                  <span className="font-bold text-success font-mono">7.0 / 10.0</span>
                </div>
              </div>

              <Button size="lg" onClick={start} className="w-full max-w-xs rounded-xl font-bold text-xs py-3.5 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 border-none shadow-md">
                Comenzar Intento
              </Button>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  // NO MORE QUESTIONS SCREEN
  if (!currentQ) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto animate-fade-in-up">
          <Card className="border-border shadow-md text-center">
            <CardContent className="py-12 px-6 space-y-5">
              <div className="text-4xl">🏁</div>
              <div className="space-y-1">
                <h1 className="text-xl font-black text-text-primary">Fin de las Preguntas</h1>
                <p className="text-text-muted text-xs font-medium">Has contestado todas las interrogantes disponibles.</p>
              </div>
              <Button onClick={finish} loading={submitting} className="w-full max-w-xs rounded-xl font-bold text-xs py-3 bg-gradient-to-r from-primary-600 to-indigo-600 border-none">
                Finalizar y Enviar Intento
              </Button>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  const q = currentQ.question;
  const points = currentQ.points ?? 1;

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Navigation row and Timer */}
        <div className="flex items-center justify-between gap-4 animate-fade-in-up">
          <Link href={`/courses/${id}/quizzes/${activityId}`} className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline">
            ← Salir del intento
          </Link>
          
          {timeLeft !== null && (
            <div className={`px-4 py-2.5 rounded-xl border font-mono font-black text-xs flex items-center gap-1.5 shadow-sm transition-all ${
              timeLeft < 60 
                ? 'bg-error-500/10 border-error/30 text-error animate-pulse' 
                : 'bg-primary-500/10 border-primary-500/20 text-primary-600 dark:text-primary-400'
            }`}>
              <Clock size={14} className={timeLeft < 60 ? 'animate-spin' : ''} />
              <span>Tiempo restante: {formatTime(timeLeft)}</span>
            </div>
          )}
        </div>

        {/* Question Card */}
        <Card className="border-border shadow-md animate-fade-in-up overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-primary-500 to-indigo-500" />
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-2 flex-wrap text-xs font-bold uppercase tracking-wider">
              <Badge variant="primary" className="border-none text-[9px] font-black px-2 py-0.5">{points} pts</Badge>
              <span className="text-text-muted font-bold font-mono">Pregunta · {q.type.replace('_', ' ')}</span>
            </div>
            
            {/* Question Text */}
            <div
              className="text-lg font-black text-text-primary leading-snug whitespace-pre-line border-b border-border/55 pb-4 font-sans"
              dangerouslySetInnerHTML={{ __html: q.questionText }}
            />

            {/* Answer Options Render */}
            {(q.type === 'MULTIPLE_CHOICE' || q.type === 'TRUE_FALSE') && (
              <div className="space-y-3">
                {q.options.map((opt) => {
                  const isSelected = answer.selectedOptionId === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-center gap-3.5 p-4 border rounded-2xl cursor-pointer transition-all duration-200 select-none ${
                        isSelected 
                          ? 'border-primary-500 bg-primary-500/[0.03] ring-1 ring-primary-500' 
                          : 'border-border/80 hover:bg-bg-subtle/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="mc"
                        checked={isSelected}
                        onChange={() => setAnswer({ selectedOptionId: opt.id })}
                        className="w-4 h-4 text-primary-600 border-border focus:ring-primary-500 focus:ring-2"
                      />
                      <span className="flex-1 text-sm font-semibold text-text-primary">{opt.text}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {q.type === 'SHORT_ANSWER' && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Escribe tu respuesta corta</label>
                <Input
                  type="text"
                  value={answer.text || ''}
                  onChange={(e) => setAnswer({ text: e.target.value })}
                  placeholder="Introduce tu respuesta aquí..."
                  className="rounded-xl py-3 px-4 text-xs font-medium"
                />
              </div>
            )}

            {q.type === 'ESSAY' && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Redacta tu ensayo</label>
                <Textarea
                  value={answer.text || ''}
                  onChange={(e) => setAnswer({ text: e.target.value })}
                  placeholder="Redacta tu respuesta aquí..."
                  rows={8}
                  className="rounded-xl p-3.5 text-xs font-medium leading-relaxed"
                />
              </div>
            )}

            {q.type === 'NUMERICAL' && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Introduce tu respuesta numérica</label>
                <Input
                  type="number"
                  step="any"
                  value={answer.value || ''}
                  onChange={(e) => setAnswer({ value: e.target.value })}
                  placeholder="0.00"
                  className="rounded-xl py-3 px-4 text-xs font-medium"
                />
              </div>
            )}

            <div className="flex gap-2 justify-end pt-5 border-t border-border/55">
              <Button 
                onClick={submitAnswer} 
                loading={submitting} 
                disabled={Object.keys(answer).length === 0}
                className="rounded-xl font-bold text-xs py-2.5 px-5 shadow-sm bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 border-none flex items-center gap-1"
              >
                <span>Siguiente pregunta</span>
                <ChevronRight size={14} />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
