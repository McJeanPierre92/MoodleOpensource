'use client';

import { useEffect, useState, use } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Select } from '@/components/ui/input';
import { MarkdownEditor, MarkdownPreview } from '@/components/ui/markdown-editor';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';
import { 
  ArrowLeft, ArrowUp, ArrowDown, Trash2, Plus, 
  FileText, Link2, FileUp, ClipboardList, Settings,
  Eye, BookOpen, Move, CheckSquare
} from 'lucide-react';

const FileUploader = dynamic(
  () => import('@/components/ui/file-uploader').then((m) => m.FileUploader),
  { ssr: false },
);

interface Section {
  id: string;
  title: string;
  summary: string | null;
  position: number;
  isVisible: boolean;
  activities: Activity[];
}

interface Activity {
  id: string;
  courseId: string;
  sectionId: string;
  type: string;
  title: string;
  description: string | null;
  position: number;
  isVisible: boolean;
  completionMode: string;
  resource?: { id: string; content: string | null; fileId: string | null };
}

const activityTypes = [
  { value: 'LABEL', label: 'Etiqueta de Texto', icon: '🏷️' },
  { value: 'RESOURCE_PAGE', label: 'Página de Contenido', icon: '📄' },
  { value: 'RESOURCE_FILE', label: 'Archivo Adjunto', icon: '📎' },
  { value: 'RESOURCE_URL', label: 'Enlace Web (URL)', icon: '🔗' },
  { value: 'ASSIGNMENT', label: 'Entrega de Tarea', icon: '📝' },
  { value: 'QUIZ', label: 'Cuestionario Evaluativo', icon: '✓' },
  { value: 'LESSON', label: 'Lección Interactiva', icon: '📖' },
  { value: 'FORUM', label: 'Foro de Discusión', icon: '💬' },
];

export default function CourseLearnPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [course, setCourse] = useState<any>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [creatingSection, setCreatingSection] = useState(false);
  const [activityForms, setActivityForms] = useState<Record<string, { open: boolean; type: string; title: string; description: string }>>({});

  const canManage = hasAnyPermission(['course.manage_content']);

  const load = async () => {
    try {
      const [c, s] = await Promise.all([
        api.get<any>(`/courses/${id}`),
        api.get<Section[]>(`/courses/${id}/sections`),
      ]);
      setCourse(c);
      setSections(s);
      setLoading(false);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const addSection = async () => {
    if (!newSectionTitle.trim()) return;
    try {
      await api.post(`/courses/${id}/sections`, { title: newSectionTitle });
      setNewSectionTitle('');
      setCreatingSection(false);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const moveSection = async (idx: number, dir: -1 | 1) => {
    const newSections = [...sections];
    const target = idx + dir;
    if (target < 0 || target >= newSections.length) return;
    [newSections[idx], newSections[target]] = [newSections[target], newSections[idx]];
    setSections(newSections);
    try {
      await api.post(`/courses/${id}/sections/reorder`, {
        orderedIds: newSections.map((s) => s.id),
      });
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
        await load();
      }
    }
  };

  const moveActivity = async (sectionIdx: number, actIdx: number, dir: -1 | 1) => {
    const newSections = [...sections];
    const acts = newSections[sectionIdx].activities;
    const target = actIdx + dir;
    if (target < 0 || target >= acts.length) return;
    [acts[actIdx], acts[target]] = [acts[target], acts[actIdx]];
    setSections(newSections);
    try {
      await api.post(`/sections/${newSections[sectionIdx].id}/activities/reorder`, {
        orderedIds: acts.map((a) => a.id),
      });
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
        await load();
      }
    }
  };

  const deleteSection = async (sectionId: string) => {
    if (!confirm('¿Eliminar esta sección? Las actividades también se eliminarán de forma permanente.')) return;
    try {
      await api.delete(`/sections/${sectionId}`);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const addActivity = async (sectionId: string) => {
    const form = activityForms[sectionId];
    if (!form || !form.title.trim() || !form.type) return;
    try {
      await api.post(`/courses/${id}/activities`, {
        sectionId,
        type: form.type,
        title: form.title,
        description: form.description || undefined,
      });
      setActivityForms((prev) => ({
        ...prev,
        [sectionId]: { open: false, type: 'LABEL', title: '', description: '' },
      }));
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const deleteActivity = async (activityId: string) => {
    if (!confirm('¿Eliminar esta actividad?')) return;
    try {
      await api.delete(`/activities/${activityId}`);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const updateResourceContent = async (activityId: string, content: string) => {
    try {
      await api.patch(`/activities/${activityId}/resource`, { content });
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
          <p className="text-text-muted text-sm font-semibold">Cargando editor del curso…</p>
        </div>
      </AppShell>
    );
  }

  if (error || !course) {
    return (
      <AppShell>
        <Card className="max-w-md mx-auto mt-12 shadow-sm">
          <CardContent className="py-12 text-center">
            <p className="text-error font-semibold">{error || 'Curso no encontrado'}</p>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap animate-fade-in-up">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-text-muted mb-1 uppercase tracking-wider">
              <Settings size={12} className="text-primary-500" />
              <span>Zona de Edición Académica</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight">
              Gestor de Contenido: {course.fullName}
            </h1>
          </div>
          <Button variant="outline" onClick={() => router.push(`/courses/${id}`)} className="rounded-xl font-bold flex items-center gap-1.5 shadow-sm text-xs">
            <Eye size={14} />
            <span>Vista Pública</span>
          </Button>
        </div>

        {error && (
          <div className="bg-error/5 border border-error/20 text-error rounded-xl p-4 font-semibold text-sm animate-fade-in">
            {error}
          </div>
        )}

        {/* Section Management Button */}
        {canManage && !creatingSection && (
          <Button onClick={() => setCreatingSection(true)} className="w-full py-3 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 border-none font-bold text-sm shadow-sm rounded-xl flex items-center justify-center gap-1.5">
            <Plus size={16} />
            <span>Nueva Sección Académica</span>
          </Button>
        )}

        {canManage && creatingSection && (
          <Card className="animate-fade-in border-dashed border-primary-400/40 bg-primary-500/5 shadow-sm">
            <CardContent className="p-5">
              <div className="flex flex-col sm:flex-row gap-3">
                <Input
                  placeholder="Título de la sección (ej. Tema 1: Fundamentos)..."
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addSection()}
                  className="rounded-xl font-medium"
                  autoFocus
                />
                <div className="flex gap-2 justify-end">
                  <Button onClick={addSection} className="rounded-xl font-bold px-5">Crear</Button>
                  <Button variant="outline" onClick={() => setCreatingSection(false)} className="rounded-xl font-bold">
                    Cancelar
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Sections Listing */}
        <div className="space-y-6">
          {sections.length === 0 && !creatingSection && (
            <Card className="border-dashed border-border/80">
              <CardContent className="text-center py-20 text-text-muted space-y-3">
                <div className="text-4xl">📚</div>
                <p className="font-bold text-sm">Este curso aún no tiene temas. ¡Crea el primero para empezar a estructurar las lecciones!</p>
              </CardContent>
            </Card>
          )}

          {sections.map((section, sIdx) => (
            <Card key={section.id} className="overflow-hidden border-border/80 shadow-sm transition-all duration-300">
              {/* Section Header Card */}
              <CardHeader className="bg-bg-subtle/40 border-b border-border/55 p-5">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-600 text-white flex items-center justify-center text-xs font-black shadow-sm flex-shrink-0">
                      {sIdx + 1}
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="text-base font-black text-text-primary leading-tight">
                        {section.title}
                      </CardTitle>
                      {section.summary && (
                        <p className="text-xs text-text-muted mt-1 leading-relaxed font-medium">{section.summary}</p>
                      )}
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1 bg-bg-base border border-border/70 rounded-xl p-1 shadow-sm">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => moveSection(sIdx, -1)}
                        disabled={sIdx === 0}
                        title="Mover arriba"
                        className="h-8 w-8 p-0 rounded-lg"
                      >
                        <ArrowUp size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => moveSection(sIdx, 1)}
                        disabled={sIdx === sections.length - 1}
                        title="Mover abajo"
                        className="h-8 w-8 p-0 rounded-lg"
                      >
                        <ArrowDown size={14} />
                      </Button>
                      <div className="h-4 w-px bg-border/60 mx-1" />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteSection(section.id)}
                        className="h-8 px-2.5 rounded-lg text-error hover:bg-error/10 text-xs font-bold flex items-center gap-1"
                      >
                        <Trash2 size={12} />
                        <span>Eliminar</span>
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>

              {/* Section Contents (Activities) */}
              <CardContent className="p-5">
                {section.activities.length > 0 && (
                  <ul className="space-y-3 mb-5">
                    {section.activities.map((act, actIdx) => (
                      <li
                        key={act.id}
                        className="border border-border/80 rounded-2xl p-4 bg-bg-base hover:border-primary-400/40 hover:shadow-sm transition-all duration-300 flex items-start gap-4"
                      >
                        {/* Drag Handle Indicator */}
                        <div className="text-text-muted mt-2 cursor-grab select-none">
                          <Move size={14} />
                        </div>

                        {/* Icon */}
                        <div className="text-2xl w-10 h-10 rounded-xl bg-bg-subtle border border-border/60 flex items-center justify-center shadow-inner flex-shrink-0">
                          {activityTypes.find((t) => t.value === act.type)?.icon || '•'}
                        </div>

                        {/* Text */}
                        <div className="flex-1 min-w-0 space-y-2 pt-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-extrabold text-sm text-text-primary leading-tight">{act.title}</p>
                            <Badge variant="default" className="text-[9px] font-bold uppercase tracking-wider bg-bg-muted/80 text-text-muted border-none">
                              {activityTypes.find((t) => t.value === act.type)?.label || act.type}
                            </Badge>
                          </div>
                          
                          {act.description && (
                            <p className="text-xs text-text-muted font-medium leading-relaxed">{act.description}</p>
                          )}

                          {/* Resource Inline Editors */}
                          {act.type === 'RESOURCE_PAGE' && act.resource && (
                            <ResourcePageEditor
                              activityId={act.id}
                              initialContent={act.resource.content || ''}
                              onSave={(c) => updateResourceContent(act.id, c)}
                              canEdit={canManage}
                            />
                          )}
                          {act.type === 'RESOURCE_URL' && act.resource && (
                            <ResourceUrlEditor
                              activityId={act.id}
                              initialContent={act.resource.content || ''}
                              onSave={(c) => updateResourceContent(act.id, c)}
                              canEdit={canManage}
                            />
                          )}
                          {act.type === 'RESOURCE_FILE' && act.resource && (
                            <ResourceFileEditor
                              activityId={act.id}
                              fileId={act.resource.fileId}
                              canEdit={canManage}
                              onChange={load}
                            />
                          )}
                        </div>

                        {/* Actions */}
                        {canManage && (
                          <div className="flex flex-col gap-1 border border-border/60 rounded-xl p-0.5 bg-bg-subtle/40">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => moveActivity(sIdx, actIdx, -1)}
                              disabled={actIdx === 0}
                              title="Mover arriba"
                              className="h-7 w-7 p-0 rounded-lg"
                            >
                              <ArrowUp size={12} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => moveActivity(sIdx, actIdx, 1)}
                              disabled={actIdx === section.activities.length - 1}
                              title="Mover abajo"
                              className="h-7 w-7 p-0 rounded-lg"
                            >
                              <ArrowDown size={12} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteActivity(act.id)}
                              className="h-7 w-7 p-0 rounded-lg text-error hover:bg-error/10"
                              title="Eliminar"
                            >
                              <Trash2 size={12} />
                            </Button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {/* Add Activity Controls */}
                {canManage && (
                  <div className="pt-2">
                    {!activityForms[section.id]?.open ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setActivityForms((prev) => ({
                            ...prev,
                            [section.id]: { open: true, type: 'LABEL', title: '', description: '' },
                          }))
                        }
                        className="rounded-xl font-bold text-xs flex items-center gap-1 border-primary-500/30 text-primary-600 hover:bg-primary-500/5 hover:text-primary-700 shadow-sm"
                      >
                        <Plus size={14} />
                        <span>Agregar actividad o recurso</span>
                      </Button>
                    ) : (
                      <Card className="border-dashed border-primary-500/40 bg-primary-500/[0.02] rounded-2xl shadow-inner animate-fade-in">
                        <CardContent className="p-4 space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <Select
                              value={activityForms[section.id]?.type || 'LABEL'}
                              onChange={(e) =>
                                setActivityForms((prev) => ({
                                  ...prev,
                                  [section.id]: {
                                    ...(prev[section.id] || { open: true, title: '', description: '' }),
                                    type: e.target.value,
                                  },
                                }))
                              }
                              className="rounded-xl font-bold text-xs"
                            >
                              {activityTypes.map((t) => (
                                <option key={t.value} value={t.value}>
                                  {t.icon} {t.label}
                                </option>
                              ))}
                            </Select>
                            <Input
                              placeholder="Título de la actividad (ej. Cuestionario 1)..."
                              value={activityForms[section.id]?.title || ''}
                              onChange={(e) =>
                                setActivityForms((prev) => ({
                                  ...prev,
                                  [section.id]: {
                                    ...(prev[section.id] || { open: true, type: 'LABEL', description: '' }),
                                    title: e.target.value,
                                  },
                                }))
                              }
                              className="md:col-span-2 rounded-xl font-medium text-xs"
                            />
                          </div>
                          
                          <Textarea
                            placeholder="Instrucciones o descripción (opcional)..."
                            value={activityForms[section.id]?.description || ''}
                            onChange={(e) =>
                              setActivityForms((prev) => ({
                                ...prev,
                                [section.id]: {
                                  ...(prev[section.id] || { open: true, type: 'LABEL', title: '' }),
                                  description: e.target.value,
                                },
                              }))
                            }
                            className="rounded-xl font-medium text-xs"
                          />
                          
                          <div className="flex gap-2 justify-end">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setActivityForms((prev) => {
                                  const c = { ...prev };
                                  delete c[section.id];
                                  return c;
                                })
                              }
                              className="rounded-xl font-bold text-xs"
                            >
                              Cancelar
                            </Button>
                            <Button size="sm" onClick={() => addActivity(section.id)} className="rounded-xl font-bold text-xs">
                              Crear Actividad
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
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

function ResourcePageEditor({
  initialContent,
  onSave,
  canEdit,
}: {
  activityId: string;
  initialContent: string;
  onSave: (content: string) => void;
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(initialContent);

  if (!canEdit) {
    return (
      <div className="mt-2.5">
        {initialContent ? (
          <div className="p-4 bg-bg-subtle border border-border rounded-xl">
            <MarkdownPreview source={initialContent} />
          </div>
        ) : (
          <p className="text-text-muted italic text-xs font-semibold">Sin contenido de lectura.</p>
        )}
      </div>
    );
  }

  if (!editing) {
    return (
      <div className="mt-2.5 space-y-2">
        <div className="p-4 bg-bg-subtle/80 border border-border/80 rounded-xl text-xs font-medium leading-relaxed">
          {content ? (
            <MarkdownPreview source={content} />
          ) : (
            <span className="text-text-muted italic">Sin contenido redactado</span>
          )}
        </div>
        <Button variant="outline" size="sm" className="rounded-xl text-xs font-bold" onClick={() => setEditing(true)}>
          Redactar Contenido
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-2.5 space-y-3 animate-fade-in">
      <MarkdownEditor
        value={content}
        onChange={setContent}
        rows={8}
        placeholder="Escribe el contenido de la página usando formato Markdown..."
      />
      <div className="flex gap-2 justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setContent(initialContent);
            setEditing(false);
          }}
          className="rounded-xl text-xs font-bold"
        >
          Cancelar
        </Button>
        <Button
          size="sm"
          onClick={() => {
            onSave(content);
            setEditing(false);
          }}
          className="rounded-xl text-xs font-bold"
        >
          Guardar Cambios
        </Button>
      </div>
    </div>
  );
}

function ResourceUrlEditor({
  initialContent,
  onSave,
  canEdit,
}: {
  activityId: string;
  initialContent: string;
  onSave: (content: string) => void;
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState(initialContent);

  if (!canEdit) {
    return (
      <div className="mt-2 flex items-center gap-1.5">
        <Link2 size={13} className="text-text-muted" />
        <a href={initialContent} target="_blank" rel="noopener" className="text-primary-600 dark:text-primary-400 hover:underline text-xs font-bold truncate max-w-sm">
          {initialContent}
        </a>
      </div>
    );
  }

  if (!editing) {
    return (
      <div className="mt-2 flex items-center gap-3 bg-bg-subtle/60 p-2.5 border border-border rounded-xl">
        <Link2 size={14} className="text-text-muted" />
        <a href={url} target="_blank" rel="noopener" className="text-primary-600 dark:text-primary-400 hover:underline text-xs font-bold flex-1 truncate">
          {url || 'Sin URL asignada'}
        </a>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)} className="h-7 px-2.5 rounded-lg text-xs font-bold border border-border">
          Modificar
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-2.5 animate-fade-in">
      <Input
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="Introduce la dirección web (https://)..."
        className="rounded-xl text-xs font-medium"
      />
      <div className="flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={() => { setUrl(initialContent); setEditing(false); }} className="rounded-xl text-xs font-bold">
          Cancelar
        </Button>
        <Button size="sm" onClick={() => { onSave(url); setEditing(false); }} className="rounded-xl text-xs font-bold">
          Confirmar
        </Button>
      </div>
    </div>
  );
}

function ResourceFileEditor({
  activityId,
  fileId,
  canEdit,
  onChange,
}: {
  activityId: string;
  fileId: string | null;
  canEdit: boolean;
  onChange: () => void;
}) {
  const handleUploaded = async (uploaded: { fileId: string }) => {
    await api.post(`/activities/${activityId}/resource/attach-file`, {
      fileId: uploaded.fileId,
    });
    onChange();
  };

  if (!fileId) {
    return canEdit ? (
      <div className="mt-3">
        <FileUploader onUploaded={handleUploaded} accept="*" />
      </div>
    ) : (
      <p className="text-xs text-text-muted mt-2.5 font-medium italic">Sin archivo adjunto.</p>
    );
  }

  return (
    <div className="mt-3 flex items-center justify-between gap-3 bg-bg-subtle/80 p-3 border border-border rounded-xl">
      <div className="flex items-center gap-2 min-w-0">
        <FileUp size={16} className="text-text-muted" />
        <code className="text-xs font-mono text-text-muted truncate font-bold">{fileId}</code>
      </div>
      {canEdit && (
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            try {
              const res = await api.get<{ url: string }>(`/files/${fileId}/download`);
              window.open(res.url, '_blank');
            } catch {}
          }}
          className="rounded-xl text-xs font-bold h-8 border-border"
        >
          Descargar
        </Button>
      )}
    </div>
  );
}
