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

interface Discussion {
  id: string;
  title: string;
  isPinned: boolean;
  isLocked: boolean;
  updatedAt: string;
  user: { id: string; firstName: string; lastName: string; avatarUrl: string | null };
  _count: { posts: number };
}

interface Forum {
  id: string;
  forumType: string;
  allowAnonymous: boolean;
  requireApproval: boolean;
  maxAttachmentMb: number;
  _count: { discussions: number; subscriptions: number };
  activity: { title: string };
}

interface Activity {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  forum: Forum | null;
}

export default function ForumPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    forumType: 'GENERAL',
    allowAnonymous: false,
    requireApproval: false,
    maxAttachmentMb: '10',
  });
  const [discussionForm, setDiscussionForm] = useState({ title: '', content: '' });
  const [subscribed, setSubscribed] = useState(false);

  const canManage = hasAnyPermission(['forum.moderate']);
  const canPost = hasAnyPermission(['forum.post']);

  const load = async () => {
    try {
      const a = await api.get<Activity>(`/activities/${activityId}`);
      let forum: Forum | null = null;
      try {
        forum = await api.get<Forum>(`/activities/${activityId}/forum`);
      } catch {
        forum = null;
      }
      const aWithForum = { ...a, forum };
      setActivity(aWithForum);
      if (forum) {
        setForm({
          forumType: forum.forumType,
          allowAnonymous: forum.allowAnonymous,
          requireApproval: forum.requireApproval,
          maxAttachmentMb: forum.maxAttachmentMb.toString(),
        });
        // Cargar discusiones
        const list = await api.get<{ items: Discussion[]; total: number }>(
          `/forums/${forum.id}/discussions`,
        );
        setDiscussions(list.items);
        setTotal(list.total);
        // Verificar suscripción
        try {
          const sub = await api.get<{ subscribed: boolean }>(`/forums/${forum.id}/subscribe`);
          setSubscribed(sub.subscribed);
        } catch {
          setSubscribed(false);
        }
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

  const createForum = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/activities/${activityId}/forum`, {
        forumType: form.forumType,
        allowAnonymous: form.allowAnonymous,
        requireApproval: form.requireApproval,
        maxAttachmentMb: parseInt(form.maxAttachmentMb, 10),
      });
      await load();
      setEditing(false);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const saveForum = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch(`/activities/${activityId}/forum`, {
        forumType: form.forumType,
        allowAnonymous: form.allowAnonymous,
        requireApproval: form.requireApproval,
        maxAttachmentMb: parseInt(form.maxAttachmentMb, 10),
      });
      await load();
      setEditing(false);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const createDiscussion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activity?.forum) return;
    try {
      const newDisc = await api.post<Discussion>(
        `/forums/${activity.forum.id}/discussions`,
        discussionForm,
      );
      setCreating(false);
      setDiscussionForm({ title: '', content: '' });
      window.location.href = `/courses/${id}/forums/${activityId}/discussions/${newDisc.id}`;
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const toggleSubscribe = async () => {
    if (!activity?.forum) return;
    try {
      if (subscribed) {
        await api.delete(`/forums/${activity.forum.id}/subscribe`);
        setSubscribed(false);
      } else {
        await api.post(`/forums/${activity.forum.id}/subscribe`, {});
        setSubscribed(true);
      }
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
        <div className="text-center py-12 text-error">Actividad no encontrada</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-[1600px] mx-auto space-y-6">
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Link href={`/courses/${id}`} className="hover:text-primary-600">
            {activity.title}
          </Link>
          <span>/</span>
          <span>Foro</span>
        </div>

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-text-primary">Foro</h1>
            {activity.description && (
              <p className="text-text-muted mt-1">{activity.description}</p>
            )}
          </div>
          {canManage && activity.forum && (
            <Button variant="outline" size="sm" onClick={() => setEditing((e) => !e)}>
              {editing ? 'Cancelar' : 'Configuración'}
            </Button>
          )}
        </div>

        {error && (
          <div className="bg-error/10 text-error px-4 py-3 rounded-md text-sm">{error}</div>
        )}

        {/* Sin foro aún */}
        {!activity.forum && !editing && canManage && (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-text-muted mb-4">
                Esta actividad aún no tiene un foro configurado.
              </p>
              <Button variant="primary" onClick={() => setEditing(true)}>
                Crear foro
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Form de creación/edición */}
        {editing && (
          <Card>
            <CardHeader>
              <CardTitle>Configuración del foro</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={activity.forum ? saveForum : createForum} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">Tipo</label>
                  <Select
                    value={form.forumType}
                    onChange={(e) => setForm({ ...form, forumType: e.target.value })}
                  >
                    <option value="GENERAL">General</option>
                    <option value="ANNOUNCEMENTS">Anuncios</option>
                    <option value="Q_AND_A">Preguntas y respuestas</option>
                    <option value="SOCIAL">Social</option>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    Tamaño máximo de adjunto (MB)
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={form.maxAttachmentMb}
                    onChange={(e) => setForm({ ...form, maxAttachmentMb: e.target.value })}
                  />
                </div>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.allowAnonymous}
                    onChange={(e) => setForm({ ...form, allowAnonymous: e.target.checked })}
                    className="rounded"
                  />
                  <span className="text-sm text-text-primary">Permitir posts anónimos</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.requireApproval}
                    onChange={(e) => setForm({ ...form, requireApproval: e.target.checked })}
                    className="rounded"
                  />
                  <span className="text-sm text-text-primary">Requerir aprobación de moderador</span>
                </label>

                <div className="flex gap-2 pt-2">
                  <Button type="submit" variant="primary">
                    Guardar
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                    Cancelar
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Foro existente */}
        {activity.forum && !editing && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">
                {total} {total === 1 ? 'discusión' : 'discusiones'} · Tipo:{' '}
                <Badge variant="info">{activity.forum.forumType}</Badge>
              </p>
              <div className="flex gap-2">
                <Button
                  variant={subscribed ? 'success' : 'outline'}
                  size="sm"
                  onClick={toggleSubscribe}
                >
                  {subscribed ? '✓ Suscrito' : 'Suscribirse'}
                </Button>
                {canPost && (
                  <Button variant="primary" size="sm" onClick={() => setCreating((c) => !c)}>
                    {creating ? 'Cancelar' : '+ Nueva discusión'}
                  </Button>
                )}
              </div>
            </div>

            {creating && (
              <Card>
                <CardHeader>
                  <CardTitle>Nueva discusión</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={createDiscussion} className="space-y-3">
                    <Input
                      placeholder="Título de la discusión"
                      value={discussionForm.title}
                      onChange={(e) =>
                        setDiscussionForm({ ...discussionForm, title: e.target.value })
                      }
                    />
                    <Textarea
                      placeholder="Contenido del primer post…"
                      rows={5}
                      value={discussionForm.content}
                      onChange={(e) =>
                        setDiscussionForm({ ...discussionForm, content: e.target.value })
                      }
                    />
                    <div className="flex gap-2">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={!discussionForm.title || !discussionForm.content}
                      >
                        Publicar
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCreating(false)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {discussions.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-text-muted">
                  Aún no hay discusiones.{' '}
                  {canPost && '¡Sé el primero en publicar!'}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {discussions.map((d) => (
                  <Link
                    key={d.id}
                    href={`/courses/${id}/forums/${activityId}/discussions/${d.id}`}
                  >
                    <Card className="hover:shadow-md transition-shadow cursor-pointer">
                      <CardContent className="py-4 flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            {d.isPinned && <Badge variant="warning">📌 Fijado</Badge>}
                            {d.isLocked && <Badge variant="error">🔒 Bloqueado</Badge>}
                            <h3 className="font-semibold text-text-primary truncate">
                              {d.title}
                            </h3>
                          </div>
                          <p className="text-xs text-text-muted">
                            por {d.user.firstName} {d.user.lastName} ·{' '}
                            {new Date(d.updatedAt).toLocaleString('es')}
                          </p>
                        </div>
                        <Badge variant="primary">{d._count.posts} posts</Badge>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
