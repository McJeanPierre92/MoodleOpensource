'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { hasAnyPermission } from '@/lib/auth';
import { 
  Pin, Lock, Unlock, Trash2, Reply, Edit3, MessageSquare, 
  ChevronRight, Calendar, AlertCircle, Clock
} from 'lucide-react';

interface Post {
  id: string;
  content: string;
  isApproved: boolean;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
  user: { id: string; firstName: string; lastName: string; avatarUrl: string | null };
}

interface Discussion {
  id: string;
  title: string;
  isPinned: boolean;
  isLocked: boolean;
  createdAt: string;
  updatedAt: string;
  user: { id: string; firstName: string; lastName: string; avatarUrl: string | null };
  posts: Post[];
}

export default function ThreadPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string; discussionId: string }>;
}) {
  const { id, activityId, discussionId } = use(params);
  const router = useRouter();
  const { state: authState } = useAuth();
  const currentUser = authState?.user;
  const [discussion, setDiscussion] = useState<Discussion | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');

  const canPost = hasAnyPermission(['forum.post']);
  const canModerate = hasAnyPermission(['forum.moderate']);

  const load = async () => {
    try {
      const d = await api.get<Discussion>(`/discussions/${discussionId}`);
      setDiscussion(d);
      setLoading(false);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [discussionId]);

  const submitReply = async (parentId: string | null) => {
    if (!replyContent.trim() || !discussion) return;
    setSubmitting(true);
    try {
      await api.post(`/discussions/${discussion.id}/posts`, {
        content: replyContent,
        parentId: parentId || undefined,
      });
      setReplyContent('');
      setReplyingTo(null);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const togglePin = async () => {
    if (!discussion) return;
    try {
      await api.patch(`/discussions/${discussion.id}/pin`, {
        isPinned: !discussion.isPinned,
      });
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const toggleLock = async () => {
    if (!discussion) return;
    try {
      await api.patch(`/discussions/${discussion.id}/lock`, {
        isLocked: !discussion.isLocked,
      });
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const deleteDiscussion = async () => {
    if (!discussion) return;
    if (!confirm('¿Eliminar esta discusión y todos sus posts?')) return;
    try {
      await api.delete(`/discussions/${discussion.id}`);
      router.push(`/courses/${id}/forums/${activityId}`);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const deletePost = async (postId: string) => {
    if (!confirm('¿Eliminar este post?')) return;
    try {
      await api.delete(`/posts/${postId}`);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const startEdit = (post: Post) => {
    setEditingPostId(post.id);
    setEditContent(post.content);
  };

  const saveEdit = async (postId: string) => {
    try {
      await api.patch(`/posts/${postId}`, { content: editContent });
      setEditingPostId(null);
      setEditContent('');
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const buildTree = (posts: Post[]): (Post & { children: Post[] })[] => {
    const map = new Map<string, Post & { children: Post[] }>();
    posts.forEach((p) => map.set(p.id, { ...p, children: [] }));
    const roots: (Post & { children: Post[] })[] = [];
    posts.forEach((p) => {
      const node = map.get(p.id)!;
      if (p.parentId && map.has(p.parentId)) {
        map.get(p.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  };

  const renderPost = (post: Post & { children: Post[] }, depth: number = 0) => {
    const isAuthor = currentUser?.id === post.user.id;
    return (
      <div key={post.id} className={depth > 0 ? 'ml-6 sm:ml-10 border-l-[3px] border-border/55 pl-4 sm:pl-6 relative' : ''}>
        {depth > 0 && <div className="absolute top-7 left-0 w-2.5 h-[3px] bg-border/55" />}
        <Card className={`overflow-hidden border-border/80 shadow-sm ${depth === 0 ? 'mb-4 border-l-[4px] border-l-primary-500' : 'mb-3'}`}>
          <CardContent className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-primary-500 to-indigo-600 text-white flex items-center justify-center text-xs font-black shadow-sm flex-shrink-0">
                {post.user.firstName[0]}
                {post.user.lastName[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-black text-text-primary">
                  {post.user.firstName} {post.user.lastName}
                </p>
                <p className="text-[10px] text-text-muted font-bold uppercase tracking-wider flex items-center gap-1 mt-0.5">
                  <Clock size={11} />
                  <span>{new Date(post.createdAt).toLocaleString()}</span>
                  {post.createdAt !== post.updatedAt && <span className="text-accent-500">· Editado</span>}
                </p>
              </div>
              {!post.isApproved && (
                <Badge variant="warning" className="text-[8px] font-black uppercase tracking-widest border-none px-2 py-0.5">Moderación Pendiente</Badge>
              )}
            </div>

            {editingPostId === post.id ? (
              <div className="space-y-3 animate-fade-in">
                <Textarea
                  rows={4}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="rounded-xl text-xs font-medium leading-relaxed"
                />
                <div className="flex gap-2 justify-end">
                  <Button
                    size="sm"
                    onClick={() => saveEdit(post.id)}
                    className="rounded-xl text-xs font-bold"
                  >
                    Guardar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingPostId(null)}
                    className="rounded-xl text-xs font-bold"
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-text-primary whitespace-pre-wrap text-sm leading-relaxed font-medium">
                {post.content}
              </p>
            )}

            {editingPostId !== post.id && canPost && !discussion?.isLocked && (
              <div className="flex gap-3 mt-1.5 pt-2 border-t border-border/45 text-[10px] font-bold uppercase tracking-wider">
                <button
                  onClick={() => {
                    setReplyingTo(replyingTo === post.id ? null : post.id);
                    setReplyContent('');
                  }}
                  className="text-primary-600 hover:text-primary-700 flex items-center gap-1 transition-colors"
                >
                  <Reply size={11} />
                  <span>Responder</span>
                </button>
                {isAuthor && (
                  <button
                    onClick={() => startEdit(post)}
                    className="text-text-muted hover:text-text-primary flex items-center gap-1 transition-colors"
                  >
                    <Edit3 size={11} />
                    <span>Editar</span>
                  </button>
                )}
                {(canModerate || isAuthor) && (
                  <button
                    onClick={() => deletePost(post.id)}
                    className="text-error hover:text-red-700 flex items-center gap-1 transition-colors"
                  >
                    <Trash2 size={11} />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>
            )}

            {replyingTo === post.id && (
              <div className="mt-4 space-y-3 p-4 border border-dashed border-primary-300 bg-primary-500/[0.01] rounded-2xl animate-fade-in">
                <Textarea
                  rows={3}
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  placeholder={`Responder a la intervención de ${post.user.firstName}…`}
                  className="rounded-xl text-xs font-medium leading-relaxed p-3.5"
                />
                <div className="flex gap-2 justify-end">
                  <Button
                    size="sm"
                    onClick={() => submitReply(post.id)}
                    disabled={submitting || !replyContent.trim()}
                    className="rounded-xl text-xs font-bold"
                  >
                    Responder
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setReplyingTo(null);
                      setReplyContent('');
                    }}
                    className="rounded-xl text-xs font-bold"
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {post.children.map((child) =>
          renderPost(child as Post & { children: Post[] }, depth + 1),
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center py-20 gap-3 animate-fade-in">
          <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
          <p className="text-text-muted text-sm font-semibold">Cargando hilo de discusión…</p>
        </div>
      </AppShell>
    );
  }

  if (error || !discussion) {
    return (
      <AppShell>
        <div className="max-w-2xl mx-auto text-center py-12">
          <p className="text-error mb-4 font-semibold">{error || 'Discusión no encontrada'}</p>
          <Link href={`/courses/${id}/forums/${activityId}`}>
            <Button variant="outline">← Volver al foro</Button>
          </Link>
        </div>
      </AppShell>
    );
  }

  const tree = buildTree(discussion.posts);

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Breadcrumb */}
        <div className="animate-fade-in-up flex items-center gap-1.5 text-xs font-bold text-text-muted uppercase tracking-wider">
          <Link href={`/courses/${id}`} className="hover:text-primary-500 transition-colors">Curso</Link>
          <ChevronRight size={12} />
          <Link href={`/courses/${id}/forums/${activityId}`} className="hover:text-primary-500 transition-colors">Foros</Link>
          <ChevronRight size={12} />
          <span className="truncate">{discussion.title}</span>
        </div>

        {/* Title and stats bar */}
        <div className="flex items-start justify-between gap-4 flex-wrap animate-fade-in-up border-b border-border/55 pb-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              {discussion.isPinned && (
                <Badge variant="warning" className="text-[9px] font-black uppercase tracking-wider border-none px-2 py-0.5">
                  Fijado 📌
                </Badge>
              )}
              {discussion.isLocked && (
                <Badge variant="error" className="text-[9px] font-black uppercase tracking-wider border-none px-2 py-0.5">
                  Bloqueado 🔒
                </Badge>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight leading-tight">
              {discussion.title}
            </h1>
          </div>
          
          {canModerate && (
            <div className="flex gap-1.5 shrink-0 bg-bg-base border border-border/70 rounded-xl p-1 shadow-sm text-xs font-bold">
              <Button variant="ghost" size="sm" onClick={togglePin} className="h-8 px-2.5 rounded-lg text-xs font-bold">
                {discussion.isPinned ? 'Desfijar' : 'Fijar'}
              </Button>
              <Button variant="ghost" size="sm" onClick={toggleLock} className="h-8 px-2.5 rounded-lg text-xs font-bold">
                {discussion.isLocked ? 'Desbloquear' : 'Bloquear'}
              </Button>
              <div className="w-px h-4 bg-border/60 align-middle self-center mx-0.5" />
              <Button variant="ghost" size="sm" onClick={deleteDiscussion} className="h-8 px-2.5 rounded-lg text-xs font-bold text-error hover:bg-error/10">
                Eliminar
              </Button>
            </div>
          )}
        </div>

        {error && (
          <div className="bg-error/5 border border-error/25 text-error rounded-xl p-4 font-semibold text-sm animate-fade-in">
            {error}
          </div>
        )}

        {/* Posts Timeline rendering */}
        <div className="space-y-3 animate-fade-in-up">
          {tree.map((p) => renderPost(p, 0))}
        </div>

        {/* General discussion Reply Box */}
        {canPost && !discussion.isLocked && replyingTo === null && (
          <Card className="animate-fade-in-up shadow-md border-border">
            <CardHeader className="pb-3 border-b border-border/55 bg-bg-subtle/10 p-5">
              <CardTitle className="text-sm font-black text-text-primary">Añadir Respuesta General</CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <Textarea
                rows={4}
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
                placeholder="Escribe tu respuesta para iniciar el diálogo..."
                className="rounded-xl text-xs font-medium leading-relaxed p-3.5"
              />
              <div className="flex justify-end pt-1">
                <Button
                  onClick={() => submitReply(null)}
                  disabled={submitting || !replyContent.trim()}
                  className="rounded-xl font-bold text-xs py-2.5 px-6 shadow-sm bg-gradient-to-r from-primary-600 to-indigo-600 border-none"
                >
                  {submitting ? 'Publicando…' : 'Publicar Respuesta'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {discussion.isLocked && (
          <Card className="border-dashed border-border shadow-inner">
            <CardContent className="py-8 text-center text-text-muted font-bold text-xs flex items-center justify-center gap-2">
              <Lock size={14} className="text-error" />
              <span>Esta discusión está bloqueada. No se permiten aportes adicionales.</span>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
