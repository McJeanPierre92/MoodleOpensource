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

interface Answer {
  id: string;
  answerText: string;
  score: number;
  feedback: string | null;
  jumpToPageId: string | null;
}

interface Page {
  id: string;
  title: string;
  content: string;
  pageType: 'CONTENT' | 'QUESTION';
  position: number;
  answers: Answer[];
}

interface Lesson {
  id: string;
  pages: Page[];
  activity: { title: string; courseId: string };
}

export default function LessonEditPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [pageForm, setPageForm] = useState({
    title: '',
    content: '',
    pageType: 'CONTENT' as 'CONTENT' | 'QUESTION',
  });
  const [newAnswerPageId, setNewAnswerPageId] = useState<string | null>(null);
  const [answerForm, setAnswerForm] = useState({
    answerText: '',
    score: '0',
    feedback: '',
    jumpToPageId: '',
  });

  const canManage = hasAnyPermission(['content.edit']);

  const load = async () => {
    try {
      const l = await api.get<Lesson>(`/activities/${activityId}/lesson`);
      setLesson(l);
      setLoading(false);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canManage) load();
  }, [activityId, canManage]);

  if (!canManage) {
    return (
      <AppShell>
        <div className="text-center py-12 text-error">No tienes permisos para editar esta lección</div>
      </AppShell>
    );
  }

  const startEditPage = (page: Page) => {
    setEditingPageId(page.id);
    setPageForm({ title: page.title, content: page.content, pageType: page.pageType });
  };

  const addPage = async () => {
    try {
      await api.post(`/lessons/${lesson?.id}/pages`, pageForm);
      setPageForm({ title: '', content: '', pageType: 'CONTENT' });
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const savePage = async (pageId: string) => {
    try {
      await api.patch(`/lessons/pages/${pageId}`, pageForm);
      setEditingPageId(null);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const deletePage = async (pageId: string) => {
    if (!confirm('¿Eliminar esta página?')) return;
    try {
      await api.delete(`/lessons/pages/${pageId}`);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const addAnswer = async (pageId: string) => {
    try {
      await api.post(`/lessons/pages/${pageId}/answers`, {
        answerText: answerForm.answerText,
        score: parseInt(answerForm.score, 10),
        feedback: answerForm.feedback || null,
        jumpToPageId: answerForm.jumpToPageId || null,
      });
      setNewAnswerPageId(null);
      setAnswerForm({ answerText: '', score: '0', feedback: '', jumpToPageId: '' });
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const deleteAnswer = async (answerId: string) => {
    if (!confirm('¿Eliminar esta respuesta?')) return;
    try {
      await api.delete(`/lessons/answers/${answerId}`);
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

  if (!lesson) {
    return (
      <AppShell>
        <div className="text-center py-12 text-error">Lección no encontrada</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Link href={`/courses/${id}`} className="hover:text-primary-600">
            {lesson.activity.title}
          </Link>
          <span>/</span>
          <Link href={`/courses/${id}/lessons/${activityId}`} className="hover:text-primary-600">
            Lección
          </Link>
          <span>/</span>
          <span>Editar páginas</span>
        </div>

        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-text-primary">Editor de páginas</h1>
          <Link href={`/courses/${id}/lessons/${activityId}`}>
            <Button variant="outline">← Volver</Button>
          </Link>
        </div>

        {error && (
          <div className="bg-error/10 text-error px-4 py-3 rounded-md text-sm">{error}</div>
        )}

        {/* Form para nueva página */}
        <Card>
          <CardHeader>
            <CardTitle>Agregar nueva página</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Input
                placeholder="Título de la página"
                value={pageForm.title}
                onChange={(e) => setPageForm({ ...pageForm, title: e.target.value })}
              />
              <Textarea
                placeholder="Contenido (puede ser texto de lectura, o el enunciado de una pregunta)"
                rows={4}
                value={pageForm.content}
                onChange={(e) => setPageForm({ ...pageForm, content: e.target.value })}
              />
              <div className="flex gap-2">
                <Select
                  value={pageForm.pageType}
                  onChange={(e) =>
                    setPageForm({ ...pageForm, pageType: e.target.value as 'CONTENT' | 'QUESTION' })
                  }
                >
                  <option value="CONTENT">Contenido (lectura)</option>
                  <option value="QUESTION">Pregunta (requiere respuestas)</option>
                </Select>
                <Button variant="primary" onClick={addPage} disabled={!pageForm.title}>
                  Agregar página
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Lista de páginas */}
        <div className="space-y-3">
          <h2 className="text-xl font-semibold text-text-primary">
            Páginas ({lesson.pages.length})
          </h2>

          {lesson.pages.length === 0 && (
            <Card>
              <CardContent className="py-8 text-center text-text-muted">
                Aún no has creado ninguna página. Usa el formulario de arriba para empezar.
              </CardContent>
            </Card>
          )}

          {lesson.pages.map((page, idx) => (
            <Card key={page.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-text-muted font-mono text-sm">#{idx + 1}</span>
                  <CardTitle>{page.title}</CardTitle>
                  <Badge variant={page.pageType === 'QUESTION' ? 'info' : 'default'}>
                    {page.pageType === 'QUESTION' ? 'Pregunta' : 'Contenido'}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      editingPageId === page.id ? setEditingPageId(null) : startEditPage(page)
                    }
                  >
                    {editingPageId === page.id ? 'Cancelar' : 'Editar'}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => deletePage(page.id)}>
                    Eliminar
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {editingPageId === page.id ? (
                  <div className="space-y-3 border-l-4 border-primary-500 pl-4">
                    <Input
                      value={pageForm.title}
                      onChange={(e) => setPageForm({ ...pageForm, title: e.target.value })}
                    />
                    <Textarea
                      rows={4}
                      value={pageForm.content}
                      onChange={(e) => setPageForm({ ...pageForm, content: e.target.value })}
                    />
                    <Select
                      value={pageForm.pageType}
                      onChange={(e) =>
                        setPageForm({
                          ...pageForm,
                          pageType: e.target.value as 'CONTENT' | 'QUESTION',
                        })
                      }
                    >
                      <option value="CONTENT">Contenido</option>
                      <option value="QUESTION">Pregunta</option>
                    </Select>
                    <Button variant="primary" size="sm" onClick={() => savePage(page.id)}>
                      Guardar cambios
                    </Button>
                  </div>
                ) : (
                  <p className="text-text-secondary whitespace-pre-wrap text-sm">
                    {page.content}
                  </p>
                )}

                {/* Respuestas (solo para QUESTION) */}
                {page.pageType === 'QUESTION' && (
                  <div className="border-t pt-3">
                    <p className="text-sm font-semibold text-text-primary mb-2">
                      Respuestas / Ramificación
                    </p>
                    {page.answers.length === 0 ? (
                      <p className="text-xs text-text-muted italic">
                        Sin respuestas. El estudiante avanzará linealmente.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {page.answers.map((a) => {
                          const jumpPage = lesson.pages.find((p) => p.id === a.jumpToPageId);
                          return (
                            <li
                              key={a.id}
                              className="flex items-center justify-between bg-bg-muted px-3 py-2 rounded"
                            >
                              <div className="flex-1">
                                <p className="text-sm font-medium text-text-primary">
                                  {a.answerText}{' '}
                                  <Badge variant="info" className="ml-1">
                                    {a.score} pts
                                  </Badge>
                                </p>
                                {a.feedback && (
                                  <p className="text-xs text-text-muted italic mt-1">
                                    💬 {a.feedback}
                                  </p>
                                )}
                                {jumpPage && (
                                  <p className="text-xs text-text-muted mt-1">
                                    → Salta a: <span className="font-medium">{jumpPage.title}</span>
                                  </p>
                                )}
                              </div>
                              <Button variant="ghost" size="sm" onClick={() => deleteAnswer(a.id)}>
                                ×
                              </Button>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {newAnswerPageId === page.id ? (
                      <div className="mt-3 space-y-2 border-l-4 border-primary-500 pl-3">
                        <Input
                          placeholder="Texto de la respuesta (ej: 'Madrid')"
                          value={answerForm.answerText}
                          onChange={(e) =>
                            setAnswerForm({ ...answerForm, answerText: e.target.value })
                          }
                        />
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            placeholder="Puntos"
                            value={answerForm.score}
                            onChange={(e) =>
                              setAnswerForm({ ...answerForm, score: e.target.value })
                            }
                          />
                          <Select
                            value={answerForm.jumpToPageId}
                            onChange={(e) =>
                              setAnswerForm({ ...answerForm, jumpToPageId: e.target.value })
                            }
                          >
                            <option value="">Siguiente página</option>
                            {lesson.pages
                              .filter((p) => p.id !== page.id)
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  Saltar a: {p.title}
                                </option>
                              ))}
                          </Select>
                        </div>
                        <Input
                          placeholder="Feedback (opcional)"
                          value={answerForm.feedback}
                          onChange={(e) =>
                            setAnswerForm({ ...answerForm, feedback: e.target.value })
                          }
                        />
                        <div className="flex gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => addAnswer(page.id)}
                            disabled={!answerForm.answerText}
                          >
                            Guardar
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setNewAnswerPageId(null)}
                          >
                            Cancelar
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => {
                          setNewAnswerPageId(page.id);
                          setAnswerForm({ answerText: '', score: '0', feedback: '', jumpToPageId: '' });
                        }}
                      >
                        + Agregar respuesta
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
