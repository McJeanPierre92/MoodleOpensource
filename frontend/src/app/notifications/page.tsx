'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';
import { 
  Bell, CheckCheck, Clock, BookOpen, GraduationCap, 
  MessageSquare, AlertCircle, Sparkles
} from 'lucide-react';

interface Notification { 
  id: string; 
  type: string; 
  title: string; 
  message: string; 
  isRead: boolean; 
  createdAt: string; 
}

const typeIcons: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  assignment_due: BookOpen,
  quiz_opens: GraduationCap,
  quiz_closes: GraduationCap,
  forum_post: MessageSquare,
  general: Bell
};

const typeColors: Record<string, { bg: string; text: string; border: string }> = {
  assignment_due: { bg: 'bg-warning-500/10', text: 'text-warning-600 dark:text-warning-400', border: 'border-l-warning-500' },
  quiz_opens: { bg: 'bg-info-500/10', text: 'text-info-600 dark:text-info-400', border: 'border-l-info-500' },
  quiz_closes: { bg: 'bg-error-500/10', text: 'text-error-600 dark:text-error-400', border: 'border-l-error-500' },
  forum_post: { bg: 'bg-primary-500/10', text: 'text-primary-600 dark:text-primary-400', border: 'border-l-primary-500' },
  general: { bg: 'bg-slate-500/10', text: 'text-slate-600 dark:text-slate-400', border: 'border-l-slate-400' },
};

export default function NotificationsPage() {
  const [notif, setNotif] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotif = () => {
    api.get<Notification[]>('/notifications')
      .then(setNotif)
      .catch((e) => { 
        if (e instanceof ApiError) setError(e.message); 
        else setError('Error al cargar notificaciones'); 
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { 
    fetchNotif(); 
  }, []);

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`, {}).catch(() => {});
    setNotif((prev) => prev.map((n) => n.id === id ? { ...n, isRead: true } : n));
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all', {}).catch(() => {});
    setNotif((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const unread = notif.filter(n => !n.isRead);

  return (
    <AppShell>
      <div className="space-y-6 max-w-[1600px] mx-auto animate-fade-in-up">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-text-primary">Notificaciones</h1>
            <p className="text-text-muted text-sm mt-1 font-medium flex items-center gap-1.5">
              <span>Bandeja de entrada</span>
              {unread.length > 0 && (
                <Badge variant="primary" className="text-[10px] font-black uppercase tracking-wider">{unread.length} sin leer</Badge>
              )}
            </p>
          </div>
          {unread.length > 0 && (
            <Button variant="outline" size="sm" onClick={markAllRead} className="gap-1.5 rounded-xl font-bold text-xs shadow-sm">
              <CheckCheck size={14} /> 
              <span>Marcar todas como leídas</span>
            </Button>
          )}
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
            <p className="text-text-muted text-sm font-semibold">Cargando tus notificaciones...</p>
          </div>
        )}

        {error && (
          <Card className="border-error-500/20 bg-error-500/5 shadow-sm">
            <CardContent className="py-8 text-center text-error font-semibold">{error}</CardContent>
          </Card>
        )}

        {!loading && !error && (
          <div className="space-y-3">
            {notif.length === 0 ? (
              <Card className="border-dashed border-border/80">
                <CardContent className="py-16 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-bg-subtle border border-border/70 flex items-center justify-center text-text-muted mx-auto shadow-sm">
                    <Bell size={24} />
                  </div>
                  <p className="text-text-muted font-bold text-sm">No tienes notificaciones en este momento.</p>
                </CardContent>
              </Card>
            ) : notif.map((n) => {
              const Icon = typeIcons[n.type] || typeIcons.general;
              const color = typeColors[n.type] || typeColors.general;
              
              return (
                <Card 
                  key={n.id} 
                  className={`border-border/75 hover:border-primary-400/30 transition-all duration-300 rounded-2xl overflow-hidden shadow-sm hover:shadow-md ${
                    !n.isRead 
                      ? `border-l-[5px] ${color.border} bg-gradient-to-r from-primary-500/[0.02] to-transparent` 
                      : 'border-l-[5px] border-l-slate-300 opacity-80'
                  }`}
                >
                  <CardContent className="p-4 sm:p-5 flex items-start gap-4">
                    {/* Circle icon */}
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm border border-border/40 ${color.bg} ${color.text}`}>
                      <Icon size={18} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 pt-0.5 space-y-1">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <p className={`text-sm leading-tight text-text-primary font-black ${!n.isRead ? '' : 'font-bold'}`}>
                          {n.title}
                        </p>
                        <span className="text-[10px] text-text-muted font-bold flex items-center gap-1 font-mono">
                          <Clock size={11} />
                          {new Date(n.createdAt).toLocaleString('es-ES', { 
                            day: 'numeric', 
                            month: 'short', 
                            hour: '2-digit', 
                            minute: '2-digit' 
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-text-muted leading-relaxed font-medium">
                        {n.message}
                      </p>
                    </div>

                    {/* Actions */}
                    {!n.isRead && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => markRead(n.id)}
                        className="text-[10px] font-black uppercase tracking-wider text-primary-500 hover:bg-primary-500/10 h-8 rounded-lg flex-shrink-0 border border-border"
                      >
                        Leída
                      </Button>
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