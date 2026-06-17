'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';

interface QuestionCategory {
  id: string;
  name: string;
  _count?: { questions: number };
}

interface Question {
  id: string;
  type: string;
  title: string | null;
  questionText: string;
  defaultPoints: number;
  options: Array<{ id: string; text: string; isCorrect: boolean }>;
}

const typeLabels: Record<string, string> = {
  MULTIPLE_CHOICE: 'Opción múltiple',
  TRUE_FALSE: 'Verdadero/Falso',
  SHORT_ANSWER: 'Respuesta corta',
  ESSAY: 'Ensayo',
  MATCHING: 'Emparejamiento',
  NUMERICAL: 'Numérica',
  CALCULATED: 'Calculada',
  DRAG_DROP: 'Arrastrar y soltar',
  FILL_IN_BLANKS: 'Rellenar huecos',
};

const typeVariants: Record<string, 'primary' | 'info' | 'success' | 'warning' | 'accent' | 'default'> = {
  MULTIPLE_CHOICE: 'primary',
  TRUE_FALSE: 'info',
  SHORT_ANSWER: 'success',
  ESSAY: 'warning',
  MATCHING: 'accent',
  NUMERICAL: 'primary',
  CALCULATED: 'info',
  DRAG_DROP: 'success',
  FILL_IN_BLANKS: 'accent',
};

export default function QuestionBankPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const [categories, setCategories] = useState<QuestionCategory[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    type: 'MULTIPLE_CHOICE' as string,
    title: '',
    questionText: '',
    defaultPoints: '1',
    options: [
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
    ] as Array<{ text: string; isCorrect: boolean }>,
  });

  const load = async () => {
    try {
      const cats = await api.get<QuestionCategory[]>('/question-categories');
      setCategories(cats);
      if (cats.length > 0 && !selectedCat) {
        setSelectedCat(cats[0].id);
      }
      setLoading(false);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!selectedCat) {
      setQuestions([]);
      return;
    }
    api
      .get<Question[]>(`/question-categories/${selectedCat}/questions`)
      .then(setQuestions)
      .catch(() => setQuestions([]));
  }, [selectedCat]);

  const createCategory = async () => {
    const name = prompt('Nombre de la nueva categoría:');
    if (!name) return;
    try {
      await api.post('/question-categories', { name });
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const addOption = () => {
    setForm({ ...form, options: [...form.options, { text: '', isCorrect: false }] });
  };

  const removeOption = (i: number) => {
    setForm({ ...form, options: form.options.filter((_, idx) => idx !== i) });
  };

  const updateOption = (i: number, field: 'text' | 'isCorrect', value: any) => {
    const newOpts = [...form.options];
    newOpts[i] = { ...newOpts[i], [field]: value };
    setForm({ ...form, options: newOpts });
  };

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCat) {
      setError('Selecciona una categoría primero');
      return;
    }
    try {
      const validOptions = form.options.filter((o) => o.text.trim());
      if (form.type !== 'ESSAY' && form.type !== 'SHORT_ANSWER' && validOptions.length === 0) {
        setError('Agrega al menos una opción');
        return;
      }

      await api.post('/questions', {
        categoryId: selectedCat,
        type: form.type,
        title: form.title || undefined,
        questionText: form.questionText,
        defaultPoints: parseFloat(form.defaultPoints),
        config: {},
        options: validOptions.map((o, idx) => ({
          text: o.text,
          isCorrect: o.isCorrect,
          position: idx,
        })),
      });

      setForm({
        type: 'MULTIPLE_CHOICE',
        title: '',
        questionText: '',
        defaultPoints: '1',
        options: [
          { text: '', isCorrect: false },
          { text: '', isCorrect: false },
        ],
      });
      setCreating(false);

      // Recargar preguntas
      const qs = await api.get<Question[]>(`/question-categories/${selectedCat}/questions`);
      setQuestions(qs);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const addToQuiz = async (questionId: string) => {
    try {
      await api.post(`/quizzes/${activityId}/questions`, { questionId });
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

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <Link href={`/courses/${id}/quizzes/${activityId}`} className="text-sm text-primary-600 hover:underline">
            ← Volver al quiz
          </Link>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-text-primary">Banco de preguntas</h1>
          <p className="text-text-muted text-sm mt-1">
            Crea preguntas y agrégalas a este quiz
          </p>
        </div>

        {error && (
          <div className="bg-error/10 border border-error/20 text-error rounded-md p-3 text-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Categorías</CardTitle>
                <Button size="sm" onClick={createCategory}>
                  +
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {categories.length === 0 ? (
                <p className="text-sm text-text-muted text-center py-4">
                  Sin categorías. Crea la primera.
                </p>
              ) : (
                <ul className="space-y-1">
                  {categories.map((c) => (
                    <li key={c.id}>
                      <button
                        onClick={() => setSelectedCat(c.id)}
                        className={`w-full text-left px-3 py-2 rounded-md text-sm ${
                          selectedCat === c.id
                            ? 'bg-primary-50 text-primary-700 font-medium'
                            : 'hover:bg-bg-subtle text-text-primary'
                        }`}
                      >
                        {c.name}{' '}
                        {c._count && (
                          <span className="text-xs text-text-muted">
                            ({c._count.questions})
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="lg:col-span-2 space-y-4">
            {!selectedCat ? (
              <Card>
                <CardContent className="text-center py-12 text-text-muted">
                  Selecciona una categoría para ver sus preguntas
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="flex justify-between items-center">
                  <p className="text-sm text-text-muted">
                    {questions.length} preguntas en esta categoría
                  </p>
                  <Button
                    size="sm"
                    onClick={() => setCreating((c) => !c)}
                  >
                    {creating ? 'Cancelar' : '+ Nueva pregunta'}
                  </Button>
                </div>

                {creating && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Nueva pregunta</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={onCreate} className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1">
                              Tipo
                            </label>
                            <Select
                              value={form.type}
                              onChange={(e) => setForm({ ...form, type: e.target.value })}
                            >
                              {Object.entries(typeLabels).map(([v, l]) => (
                                <option key={v} value={v}>
                                  {l}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1">
                              Puntos
                            </label>
                            <Input
                              type="number"
                              step="0.1"
                              min="0"
                              value={form.defaultPoints}
                              onChange={(e) => setForm({ ...form, defaultPoints: e.target.value })}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-text-secondary mb-1">
                            Identificador interno (opcional)
                          </label>
                          <Input
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                            placeholder="ej: ACID-001"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-text-secondary mb-1">
                            Enunciado *
                          </label>
                          <Textarea
                            required
                            value={form.questionText}
                            onChange={(e) => setForm({ ...form, questionText: e.target.value })}
                            rows={3}
                            placeholder="Escribe aquí la pregunta. Puedes usar HTML básico (<p>, <strong>, <em>)."
                          />
                        </div>

                        {form.type !== 'ESSAY' && (
                          <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1">
                              Opciones (marca las correctas)
                            </label>
                            <div className="space-y-2">
                              {form.options.map((opt, i) => (
                                <div key={i} className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={opt.isCorrect}
                                    onChange={(e) =>
                                      updateOption(i, 'isCorrect', e.target.checked)
                                    }
                                    className="w-4 h-4"
                                  />
                                  <Input
                                    value={opt.text}
                                    onChange={(e) =>
                                      updateOption(i, 'text', e.target.value)
                                    }
                                    placeholder={`Opción ${i + 1}`}
                                    className="flex-1"
                                  />
                                  {form.options.length > 2 && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => removeOption(i)}
                                    >
                                      ×
                                    </Button>
                                  )}
                                </div>
                              ))}
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={addOption}
                              className="mt-2"
                            >
                              + Agregar opción
                            </Button>
                          </div>
                        )}

                        <div className="flex gap-2 justify-end">
                          <Button type="submit">Crear pregunta</Button>
                        </div>
                      </form>
                    </CardContent>
                  </Card>
                )}

                {questions.length === 0 && !creating ? (
                  <Card>
                    <CardContent className="text-center py-12 text-text-muted">
                      Esta categoría no tiene preguntas.
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {questions.map((q) => (
                      <Card key={q.id}>
                        <CardContent className="py-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <Badge variant={typeVariants[q.type] || 'default'}>
                                  {typeLabels[q.type] || q.type}
                                </Badge>
                                <span className="text-xs text-text-muted">
                                  {q.defaultPoints} pts
                                </span>
                                {q.title && (
                                  <code className="text-xs text-text-muted font-mono">
                                    {q.title}
                                  </code>
                                )}
                              </div>
                              <div
                                className="text-sm text-text-primary"
                                dangerouslySetInnerHTML={{ __html: q.questionText }}
                              />
                              {q.options.length > 0 && (
                                <ul className="mt-2 space-y-1">
                                  {q.options.map((opt) => (
                                    <li
                                      key={opt.id}
                                      className={`text-xs flex items-center gap-1 ${
                                        opt.isCorrect
                                          ? 'text-success font-medium'
                                          : 'text-text-muted'
                                      }`}
                                    >
                                      {opt.isCorrect ? '✓' : '○'} {opt.text}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => addToQuiz(q.id)}
                            >
                              + Agregar
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
