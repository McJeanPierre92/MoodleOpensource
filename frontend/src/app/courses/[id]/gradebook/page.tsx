'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';
import { 
  Calculator, Layers, BookOpen, User, FolderPlus, 
  PlusCircle, RefreshCw, ChevronRight, Award, AlertTriangle
} from 'lucide-react';

interface Category {
  id: string;
  name: string;
  parentId: string | null;
  weight: number;
  aggregation: string;
  dropLowest: number;
  _count: { items: number; children: number };
}

interface GradeItem {
  id: string;
  name: string;
  maxGrade: number;
  weight: number;
  aggregation: string;
  category: { id: string; name: string } | null;
  activity: { id: string; title: string; type: string } | null;
}

interface GradebookResult {
  userId: string;
  courseId: string;
  finalGrade: number | null;
  items: { itemId: string; name: string; raw: number | null; final: number | null; percent: number | null }[];
  categories: { categoryId: string; name: string; percent: number | null }[];
}

interface Enrollment {
  user: { id: string; firstName: string; lastName: string; email: string };
}

const aggregationLabels: Record<string, string> = {
  WEIGHTED_MEAN: 'Media ponderada',
  MEAN: 'Media de notas',
  MEDIAN: 'Mediana',
  MODE: 'Moda',
  HIGHEST: 'Nota más alta',
  LOWEST: 'Nota más baja',
  SUM: 'Suma de notas',
  NATURAL: 'Natural',
};

export default function GradebookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<GradeItem[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [result, setResult] = useState<GradebookResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [creatingItem, setCreatingItem] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', weight: '1.0', aggregation: 'WEIGHTED_MEAN' });
  const [itemForm, setItemForm] = useState({ name: '', categoryId: '', maxGrade: '10', weight: '1.0' });

  const canEdit = hasAnyPermission(['grade.edit']);
  const canViewAll = hasAnyPermission(['grade.view_all']);

  const load = async () => {
    try {
      const [cats, itms, courseData] = await Promise.all([
        api.get<Category[]>(`/courses/${id}/grade-categories`),
        api.get<GradeItem[]>(`/courses/${id}/grade-items`),
        api.get<{ enrollments: Enrollment[] }>(`/courses/${id}`),
      ]);
      setCategories(cats);
      setItems(itms);
      setEnrollments(courseData.enrollments || []);
      if (!selectedUser && courseData.enrollments?.length) {
        setSelectedUser(courseData.enrollments[0].user.id);
      }
      setLoading(false);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!selectedUser || !canViewAll) return;
    api
      .get<GradebookResult>(`/courses/${id}/gradebook/student/${selectedUser}`)
      .then(setResult)
      .catch(() => setResult(null));
  }, [selectedUser, id, canViewAll]);

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/courses/${id}/grade-categories`, {
        name: catForm.name,
        weight: parseFloat(catForm.weight),
        aggregation: catForm.aggregation,
      });
      setCatForm({ name: '', weight: '1.0', aggregation: 'WEIGHTED_MEAN' });
      setCreatingCategory(false);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const createItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/courses/${id}/grade-items`, {
        name: itemForm.name,
        categoryId: itemForm.categoryId || undefined,
        maxGrade: parseFloat(itemForm.maxGrade),
        weight: parseFloat(itemForm.weight),
      });
      setItemForm({ name: '', categoryId: '', maxGrade: '10', weight: '1.0' });
      setCreatingItem(false);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const deleteCategory = async (cid: string) => {
    if (!confirm('¿Eliminar categoría? Sus items quedarán sin categoría.')) return;
    try {
      await api.delete(`/grade-categories/${cid}`);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const deleteItem = async (iid: string) => {
    if (!confirm('¿Eliminar item?')) return;
    try {
      await api.delete(`/grade-items/${iid}`);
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
        <div className="flex flex-col items-center justify-center py-20 gap-3 animate-fade-in">
          <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
          <p className="text-text-muted text-sm font-semibold">Cargando libro de calificaciones…</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-[1600px] mx-auto space-y-6">
        {/* Breadcrumb */}
        <div className="animate-fade-in-up flex items-center gap-1.5 text-xs font-bold text-text-muted uppercase tracking-wider">
          <Link href={`/courses/${id}`} className="hover:text-primary-500 transition-colors">
            Curso
          </Link>
          <ChevronRight size={12} />
          <span>Calificaciones</span>
        </div>

        {/* Header Title */}
        <div className="flex items-center justify-between gap-4 flex-wrap animate-fade-in-up">
          <div>
            <h1 className="text-3xl font-black text-text-primary tracking-tight">Libro de Calificaciones</h1>
            <p className="text-text-muted text-sm mt-1 font-medium">Administra ponderaciones y visualiza el progreso académico.</p>
          </div>
          {canEdit && (
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await api.post(`/courses/${id}/gradebook/recalculate`, {});
                  await load();
                } catch (e) {
                  if (e instanceof ApiError) {
                    const b = e.body as { message?: string } | null;
                    setError(b?.message || e.message);
                  }
                }
              }}
              className="rounded-xl font-bold text-xs shadow-sm flex items-center gap-1.5 border-primary-500/20 text-primary-600 hover:bg-primary-500/5 hover:text-primary-700"
            >
              <RefreshCw size={14} />
              <span>Recalcular Notas</span>
            </Button>
          )}
        </div>

        {error && (
          <div className="bg-error/5 border border-error/20 text-error rounded-xl p-4 font-semibold text-sm animate-fade-in">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Categorías */}
          <Card className="shadow-sm border-border/80 animate-fade-in-up">
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/55 bg-bg-subtle/20 p-5">
              <CardTitle className="text-base font-black flex items-center gap-2 text-text-primary">
                <Layers size={16} className="text-primary-500" />
                <span>Categorías ({categories.length})</span>
              </CardTitle>
              {canEdit && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setCreatingCategory((c) => !c)}
                  className="h-8 px-2.5 rounded-lg text-xs font-bold border border-border"
                >
                  {creatingCategory ? 'Cancelar' : '+ Nueva'}
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-5 space-y-3.5">
              {creatingCategory && (
                <form onSubmit={createCategory} className="space-y-3.5 p-4 border border-dashed border-primary-300 bg-primary-500/[0.02] rounded-2xl animate-fade-in">
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Nombre</label>
                    <Input
                      placeholder="Ej. Exámenes Parciales..."
                      value={catForm.name}
                      onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                      className="rounded-xl text-xs font-medium"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Ponderación (Peso)</label>
                    <Input
                      type="number"
                      step="0.05"
                      placeholder="Peso (ej. 0.40)..."
                      value={catForm.weight}
                      onChange={(e) => setCatForm({ ...catForm, weight: e.target.value })}
                      className="rounded-xl text-xs font-medium"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Método de Agregación</label>
                    <Select
                      value={catForm.aggregation}
                      onChange={(e) => setCatForm({ ...catForm, aggregation: e.target.value })}
                      className="rounded-xl text-xs font-bold"
                    >
                      <option value="WEIGHTED_MEAN">Media ponderada de calificaciones</option>
                      <option value="MEAN">Media simple de calificaciones</option>
                      <option value="MEDIAN">Mediana de calificaciones</option>
                      <option value="HIGHEST">Calificación más alta</option>
                      <option value="LOWEST">Calificación más baja</option>
                      <option value="SUM">Suma de calificaciones</option>
                    </Select>
                  </div>
                  <Button size="sm" type="submit" className="w-full rounded-xl font-bold text-xs py-2 bg-gradient-to-r from-primary-600 to-indigo-600 border-none">
                    Crear Categoría
                  </Button>
                </form>
              )}

              {categories.length === 0 ? (
                <p className="text-xs text-text-muted font-medium italic text-center py-6">Sin categorías creadas.</p>
              ) : (
                <div className="space-y-2">
                  {categories.map((c) => (
                    <div key={c.id} className="flex items-center justify-between p-3 bg-bg-subtle/70 hover:bg-bg-subtle border border-border rounded-xl transition-all">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-text-primary truncate">{c.name}</p>
                        <p className="text-[10px] text-text-muted font-bold mt-1 uppercase tracking-wider">
                          Peso: {c.weight} · Agg: {aggregationLabels[c.aggregation] || c.aggregation}
                        </p>
                      </div>
                      {canEdit && (
                        <Button variant="ghost" size="sm" onClick={() => deleteCategory(c.id)} className="h-7 w-7 p-0 rounded-lg text-error hover:bg-error/10">
                          ×
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Items */}
          <Card className="shadow-sm border-border/80 animate-fade-in-up">
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/55 bg-bg-subtle/20 p-5">
              <CardTitle className="text-base font-black flex items-center gap-2 text-text-primary">
                <Calculator size={16} className="text-accent-500" />
                <span>Items Evaluativos ({items.length})</span>
              </CardTitle>
              {canEdit && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setCreatingItem((c) => !c)}
                  className="h-8 px-2.5 rounded-lg text-xs font-bold border border-border"
                >
                  {creatingItem ? 'Cancelar' : '+ Nuevo'}
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-5 space-y-3.5">
              {creatingItem && (
                <form onSubmit={createItem} className="space-y-3.5 p-4 border border-dashed border-primary-300 bg-primary-500/[0.02] rounded-2xl animate-fade-in">
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Nombre del Item</label>
                    <Input
                      placeholder="Ej. Tarea 1: Ensayo..."
                      value={itemForm.name}
                      onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                      className="rounded-xl text-xs font-medium"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Categorización</label>
                    <Select
                      value={itemForm.categoryId}
                      onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
                      className="rounded-xl text-xs font-bold"
                    >
                      <option value="">Sin categoría (Por defecto)</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Nota Máxima</label>
                      <Input
                        type="number"
                        step="0.5"
                        placeholder="Nota Máx (ej. 10)..."
                        value={itemForm.maxGrade}
                        onChange={(e) => setItemForm({ ...itemForm, maxGrade: e.target.value })}
                        className="rounded-xl text-xs font-medium"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Peso</label>
                      <Input
                        type="number"
                        step="0.05"
                        placeholder="Peso (ej. 1.0)..."
                        value={itemForm.weight}
                        onChange={(e) => setItemForm({ ...itemForm, weight: e.target.value })}
                        className="rounded-xl text-xs font-medium"
                        required
                      />
                    </div>
                  </div>
                  <Button size="sm" type="submit" className="w-full rounded-xl font-bold text-xs py-2 bg-gradient-to-r from-primary-600 to-indigo-600 border-none">
                    Crear Item Evaluativo
                  </Button>
                </form>
              )}

              {items.length === 0 ? (
                <p className="text-xs text-text-muted font-medium italic text-center py-6">Sin items de calificación.</p>
              ) : (
                <div className="space-y-2">
                  {items.map((it) => (
                    <div key={it.id} className="flex items-center justify-between p-3 bg-bg-subtle/70 hover:bg-bg-subtle border border-border rounded-xl transition-all">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-text-primary truncate">{it.name}</p>
                        <p className="text-[10px] text-text-muted font-bold mt-1 uppercase tracking-wider">
                          Categoría: {it.category?.name || 'Por defecto'} · Nota máx: {it.maxGrade} · Peso: {it.weight}
                        </p>
                      </div>
                      {canEdit && (
                        <Button variant="ghost" size="sm" onClick={() => deleteItem(it.id)} className="h-7 w-7 p-0 rounded-lg text-error hover:bg-error/10">
                          ×
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Resumen por estudiante */}
          <Card className="shadow-sm border-border/80 animate-fade-in-up">
            <CardHeader className="pb-3 border-b border-border/55 bg-bg-subtle/20 p-5">
              <CardTitle className="text-base font-black flex items-center gap-2 text-text-primary">
                <User size={16} className="text-success" />
                <span>Progreso por Alumno</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Estudiante</label>
                <Select value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)} className="rounded-xl text-xs font-bold">
                  <option value="">Selecciona un alumno...</option>
                  {enrollments.map((e) => (
                    <option key={e.user.id} value={e.user.id}>
                      {e.user.firstName} {e.user.lastName} ({e.user.email})
                    </option>
                  ))}
                </Select>
              </div>

              {result && (
                <div className="space-y-4 animate-fade-in pt-2">
                  {/* Final Grade Graphic Box */}
                  {(() => {
                    const grade = result.finalGrade;
                    let colorClass = 'text-primary-500';
                    let progressBg = 'stroke-primary-500/20';
                    let progressFill = 'stroke-primary-500';
                    let badgeLabel = 'Pendiente';

                    if (grade !== null && grade !== undefined) {
                      if (grade >= 7) {
                        colorClass = 'text-success';
                        progressBg = 'stroke-success/20';
                        progressFill = 'stroke-success';
                        badgeLabel = 'Aprobado';
                      } else if (grade >= 5) {
                        colorClass = 'text-warning-500';
                        progressBg = 'stroke-warning-500/20';
                        progressFill = 'stroke-warning-500';
                        badgeLabel = 'En riesgo';
                      } else {
                        colorClass = 'text-error';
                        progressBg = 'stroke-error/20';
                        progressFill = 'stroke-error';
                        badgeLabel = 'Reprobado';
                      }
                    }
                    
                    const score = grade ?? 0;
                    const percent = Math.min(100, Math.max(0, score * 10)); // Scale to 100%
                    const radius = 35;
                    const stroke = 6;
                    const normalizedRadius = radius - stroke * 2;
                    const circumference = normalizedRadius * 2 * Math.PI;
                    const strokeDashoffset = circumference - (percent / 100) * circumference;

                    return (
                      <div className="flex items-center gap-4 p-4 bg-bg-subtle/80 border border-border rounded-2xl shadow-sm">
                        {/* Circular Progress Gauge */}
                        <div className="relative flex-shrink-0" style={{ width: radius * 2, height: radius * 2 }}>
                          <svg className="rotate-[-90deg]" width={radius * 2} height={radius * 2}>
                            <circle
                              className={progressBg}
                              fill="transparent"
                              strokeWidth={stroke}
                              r={normalizedRadius}
                              cx={radius}
                              cy={radius}
                            />
                            <circle
                              className={`${progressFill} transition-all duration-500`}
                              fill="transparent"
                              strokeWidth={stroke}
                              strokeDasharray={circumference + ' ' + circumference}
                              style={{ strokeDashoffset }}
                              r={normalizedRadius}
                              cx={radius}
                              cy={radius}
                            />
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-base font-black text-text-primary leading-none">
                              {grade?.toFixed(1) ?? '—'}
                            </span>
                          </div>
                        </div>

                        {/* Title details */}
                        <div className="space-y-1 min-w-0">
                          <p className="text-[10px] text-text-muted font-extrabold uppercase tracking-widest leading-none">Nota Final del Curso</p>
                          <p className={`text-sm font-black leading-none ${colorClass}`}>{badgeLabel}</p>
                          <p className="text-[10px] text-text-muted font-medium mt-1 leading-tight">Escala de aprobación: Aprobado &ge; 7.0</p>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Categories Breakdown */}
                  {result.categories.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Por Categoría</p>
                      <div className="space-y-2">
                        {result.categories.map((c) => {
                          const val = c.percent ?? 0;
                          return (
                            <div key={c.categoryId} className="space-y-1">
                              <div className="flex justify-between text-xs font-bold text-text-secondary">
                                <span className="truncate">{c.name}</span>
                                <span>{c.percent !== null ? `${c.percent.toFixed(1)}%` : '—'}</span>
                              </div>
                              <div className="h-1.5 w-full bg-bg-muted rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-primary-500 rounded-full transition-all" 
                                  style={{ width: `${val}%` }} 
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Itemized list */}
                  {result.items.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted">Desglose de Calificaciones</p>
                      <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                        {result.items.map((it) => (
                          <div key={it.itemId} className="flex justify-between items-center text-xs font-semibold p-2.5 bg-bg-subtle/50 rounded-xl border border-border/50">
                            <span className="text-text-secondary truncate flex-1 pr-3">{it.name}</span>
                            <span className="font-mono text-text-primary font-bold">
                              {it.raw?.toFixed(1) ?? '—'}{' '}
                              <span className="text-[10px] text-text-muted font-bold">
                                ({it.percent !== null ? `${it.percent.toFixed(0)}%` : '—'})
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
