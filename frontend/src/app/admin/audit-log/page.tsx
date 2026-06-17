'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';
import { 
  ScrollText, Filter, Terminal, User, FileCode, 
  Clock, ShieldAlert, ChevronLeft, ChevronRight, Activity
} from 'lucide-react';

interface AuditEntry {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user: { id: string; firstName: string; lastName: string; email: string } | null;
}

const ACTION_COLORS: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
  CREATE: 'success',
  UPDATE: 'info',
  DELETE: 'error',
  LOGIN: 'default',
  LOGOUT: 'default',
  PUBLISH: 'success',
  ARCHIVE: 'warning',
  GRADE: 'info',
  ENROLL: 'success',
  UNENROLL: 'warning',
};

export default function AuditLogPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState({
    userId: '',
    entityType: '',
    action: '',
    from: '',
    to: '',
  });
  const [page, setPage] = useState(0);
  const pageSize = 50;

  const canView = hasAnyPermission(['org.view_audit']);

  const load = async () => {
    if (!canView) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('limit', String(pageSize));
      params.set('offset', String(page * pageSize));
      if (filter.userId) params.set('userId', filter.userId);
      if (filter.entityType) params.set('entityType', filter.entityType);
      if (filter.action) params.set('action', filter.action);
      if (filter.from) params.set('from', new Date(filter.from).toISOString());
      if (filter.to) params.set('to', new Date(filter.to).toISOString());
      const res = await api.get<{ items: AuditEntry[]; total: number }>(`/audit-log?${params}`);
      setEntries(res.items);
      setTotal(res.total);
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
  }, [page, canView]);

  if (!canView) {
    return (
      <AppShell>
        <div className="max-w-md mx-auto mt-12 shadow-sm">
          <Card className="border-error-500/25 bg-error-500/5">
            <CardContent className="py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-error-500/10 text-error flex items-center justify-center mx-auto">
                <ShieldAlert size={24} />
              </div>
              <p className="text-error font-semibold">No tienes permisos para ver el log de auditoría</p>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-[1600px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap animate-fade-in-up">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-text-muted mb-1 uppercase tracking-wider">
              <ScrollText size={12} className="text-primary-500" />
              <span>Bitácora de Eventos de Seguridad</span>
            </div>
            <h1 className="text-3xl font-black text-text-primary tracking-tight">Log de Auditoría</h1>
          </div>
          <div className="flex items-center gap-2 text-sm text-text-muted bg-bg-base border border-border px-3 py-1.5 rounded-xl shadow-sm">
            <Badge variant="primary" className="text-[10px] font-bold">{total}</Badge>
            <span className="font-semibold">entradas registradas</span>
          </div>
        </div>

        {error && (
          <div className="bg-error/5 border border-error/20 text-error rounded-xl p-4 font-semibold text-sm animate-fade-in">
            {error}
          </div>
        )}

        {/* Filters */}
        <Card className="animate-fade-in-up shadow-sm">
          <CardHeader className="border-b border-border/60 pb-3 p-5">
            <CardTitle className="text-xs font-bold flex items-center gap-2 text-text-muted uppercase tracking-wider">
              <Filter size={14} />
              <span>Filtros de Búsqueda</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3.5">
              <div className="space-y-1">
                <label className="text-[9px] font-extrabold uppercase tracking-wider text-text-muted">ID de Usuario</label>
                <Input
                  placeholder="Filtrar por User ID..."
                  value={filter.userId}
                  onChange={(e) => setFilter({ ...filter, userId: e.target.value })}
                  className="rounded-xl text-xs font-medium"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-extrabold uppercase tracking-wider text-text-muted">Tipo de Entidad</label>
                <Input
                  placeholder="Ej. Course, Section, Quiz..."
                  value={filter.entityType}
                  onChange={(e) => setFilter({ ...filter, entityType: e.target.value })}
                  className="rounded-xl text-xs font-medium"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-extrabold uppercase tracking-wider text-text-muted">Acción</label>
                <Input
                  placeholder="Ej. CREATE, UPDATE, DELETE..."
                  value={filter.action}
                  onChange={(e) => setFilter({ ...filter, action: e.target.value })}
                  className="rounded-xl text-xs font-medium"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-extrabold uppercase tracking-wider text-text-muted">Desde</label>
                <Input
                  type="datetime-local"
                  value={filter.from}
                  onChange={(e) => setFilter({ ...filter, from: e.target.value })}
                  className="rounded-xl text-xs font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-extrabold uppercase tracking-wider text-text-muted">Hasta</label>
                <Input
                  type="datetime-local"
                  value={filter.to}
                  onChange={(e) => setFilter({ ...filter, to: e.target.value })}
                  className="rounded-xl text-xs font-bold"
                />
              </div>
            </div>
            
            <div className="flex gap-2 justify-end pt-2 border-t border-border/50">
              <Button 
                variant="outline"
                onClick={() => {
                  setFilter({ userId: '', entityType: '', action: '', from: '', to: '' });
                  setPage(0);
                  setTimeout(load, 0);
                }}
                className="rounded-xl font-bold text-xs"
              >
                Limpiar
              </Button>
              <Button 
                variant="primary" 
                onClick={() => { setPage(0); load(); }}
                className="rounded-xl font-bold text-xs px-5 bg-gradient-to-r from-primary-600 to-indigo-600 border-none shadow-sm"
              >
                Aplicar filtros
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Audit Log Entries List */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-8 h-8 border-2 border-primary-500 border-r-transparent rounded-full animate-spin" />
            <p className="text-text-muted text-sm font-semibold">Cargando bitácora de eventos…</p>
          </div>
        ) : entries.length === 0 ? (
          <Card className="border-dashed border-border/80 animate-fade-in">
            <CardContent className="py-16 text-center text-text-muted space-y-3">
              <div className="text-4xl">📭</div>
              <p className="font-semibold text-sm">Sin registros que coincidan con los filtros aplicados.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3 animate-fade-in-up">
            {entries.map((e) => {
              const color = ACTION_COLORS[e.action] || 'default';
              return (
                <Card key={e.id} className="border-border/80 shadow-sm hover:border-primary-400/20 hover:shadow-md transition-all duration-300">
                  <CardContent className="p-4 sm:p-5 flex items-start gap-4">
                    <div className="flex-shrink-0 pt-0.5">
                      <Badge variant={color} className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 border-none">
                        {e.action}
                      </Badge>
                    </div>
                    
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="text-xs sm:text-sm font-semibold text-text-secondary leading-snug">
                          <span className="font-extrabold text-text-primary">
                            {e.user ? `${e.user.firstName} ${e.user.lastName}` : 'Sistema (Automatizado)'}
                          </span>
                          <span className="text-text-muted"> · realizó cambios en · </span>
                          <span className="font-bold text-primary-600 dark:text-primary-400">
                            {e.entityType}
                          </span>
                          <code className="ml-1.5 bg-bg-muted/80 text-[10px] text-text-muted font-bold font-mono px-2 py-0.5 rounded border border-border">
                            {e.entityId.substring(0, 8)}…
                          </code>
                        </div>

                        <span className="text-[10px] text-text-muted font-bold font-mono flex items-center gap-1">
                          <Clock size={11} />
                          {new Date(e.createdAt).toLocaleString()}
                        </span>
                      </div>

                      {/* JSON Details toggle */}
                      {e.newValues && Object.keys(e.newValues).length > 0 && (
                        <details className="group">
                          <summary className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted cursor-pointer hover:text-primary-500 transition-colors flex items-center gap-1 select-none">
                            <FileCode size={11} />
                            <span>Ver detalles técnicos (JSON)</span>
                          </summary>
                          <pre className="text-[10px] font-mono bg-bg-subtle/80 p-3 rounded-2xl mt-2 overflow-x-auto max-w-full border border-border/80 text-text-secondary max-h-48 overflow-y-auto leading-relaxed shadow-inner">
                            {JSON.stringify(e.newValues, null, 2)}
                          </pre>
                        </details>
                      )}

                      {/* Metadata */}
                      {(e.ipAddress || e.userAgent) && (
                        <div className="flex gap-4 flex-wrap text-[10px] font-mono text-text-muted font-bold pt-1 border-t border-border/45">
                          {e.ipAddress && <span>IP: {e.ipAddress}</span>}
                          {e.userAgent && <span className="truncate max-w-xs sm:max-w-md">Cliente: {e.userAgent}</span>}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Paginator */}
        {!loading && entries.length > 0 && (
          <div className="flex items-center justify-between pt-2 animate-fade-in-up">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="rounded-xl font-bold text-xs flex items-center gap-1 shadow-sm px-4"
            >
              <ChevronLeft size={14} />
              <span>Anterior</span>
            </Button>
            <span className="text-xs font-bold text-text-muted">
              Página {page + 1} de {Math.max(1, Math.ceil(total / pageSize))}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={(page + 1) * pageSize >= total}
              className="rounded-xl font-bold text-xs flex items-center gap-1 shadow-sm px-4"
            >
              <span>Siguiente</span>
              <ChevronRight size={14} />
            </Button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
