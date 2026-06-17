'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface LtiTool {
  id: string;
  name: string;
  launchUrl: string;
  consumerKey: string;
  consumerSecret: string;
  customParams: Record<string, unknown> | null;
  active: boolean;
  createdAt: string;
}

export default function LtiToolsPage() {
  const [tools, setTools] = useState<LtiTool[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    launchUrl: '',
    consumerKey: '',
    consumerSecret: '',
    customParams: '',
  });

  const canConfigure = hasAnyPermission(['lti.configure']);

  const load = async () => {
    try {
      const res = await api.get<LtiTool[]>('/lti-tools');
      setTools(res);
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
    if (canConfigure) load();
  }, [canConfigure]);

  if (!canConfigure) {
    return (
      <AppShell>
        <div className="text-center py-12 text-error">
          No tienes permisos para configurar herramientas LTI
        </div>
      </AppShell>
    );
  }

  const resetForm = () => {
    setForm({ name: '', launchUrl: '', consumerKey: '', consumerSecret: '', customParams: '' });
    setEditingId(null);
  };

  const startEdit = (t: LtiTool) => {
    setEditingId(t.id);
    setForm({
      name: t.name,
      launchUrl: t.launchUrl,
      consumerKey: t.consumerKey,
      consumerSecret: t.consumerSecret,
      customParams: t.customParams ? JSON.stringify(t.customParams, null, 2) : '',
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    let customParamsParsed: Record<string, unknown> | null = null;
    if (form.customParams.trim()) {
      try {
        customParamsParsed = JSON.parse(form.customParams);
      } catch {
        setError('customParams debe ser JSON válido');
        return;
      }
    }
    const body = {
      name: form.name,
      launchUrl: form.launchUrl,
      consumerKey: form.consumerKey,
      consumerSecret: form.consumerSecret,
      customParams: customParamsParsed,
    };
    try {
      if (editingId) {
        await api.patch(`/lti-tools/${editingId}`, body);
      } else {
        await api.post('/lti-tools', body);
      }
      resetForm();
      setCreating(false);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const remove = async (id: string) => {
    if (!confirm('¿Eliminar esta herramienta LTI?')) return;
    try {
      await api.delete(`/lti-tools/${id}`);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const toggleActive = async (t: LtiTool) => {
    try {
      await api.patch(`/lti-tools/${t.id}`, { active: !t.active });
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

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-text-primary">Herramientas LTI</h1>
            <p className="text-sm text-text-muted mt-1">
              Conecta herramientas externas (Kaltura, Zoom, H5P, etc.) vía LTI 1.0/1.3
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              resetForm();
              setCreating((c) => !c);
            }}
          >
            {creating ? 'Cancelar' : '+ Nueva herramienta'}
          </Button>
        </div>

        {error && (
          <div className="bg-error/10 text-error px-4 py-3 rounded-md text-sm">{error}</div>
        )}

        {creating && (
          <Card>
            <CardHeader>
              <CardTitle>{editingId ? 'Editar' : 'Nueva'} herramienta LTI</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={save} className="space-y-3">
                <Input
                  placeholder="Nombre (ej: Zoom, Kaltura)"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
                <Input
                  placeholder="Launch URL (https://tool.com/lti/launch)"
                  value={form.launchUrl}
                  onChange={(e) => setForm({ ...form, launchUrl: e.target.value })}
                  required
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Input
                    placeholder="Consumer Key"
                    value={form.consumerKey}
                    onChange={(e) => setForm({ ...form, consumerKey: e.target.value })}
                    required
                  />
                  <Input
                    type="password"
                    placeholder="Consumer Secret"
                    value={form.consumerSecret}
                    onChange={(e) => setForm({ ...form, consumerSecret: e.target.value })}
                    required
                  />
                </div>
                <Textarea
                  rows={4}
                  placeholder='Custom params (JSON opcional): {"resource_link_id": "abc"}'
                  value={form.customParams}
                  onChange={(e) => setForm({ ...form, customParams: e.target.value })}
                />
                <div className="flex gap-2">
                  <Button type="submit" variant="primary">
                    Guardar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      resetForm();
                      setCreating(false);
                    }}
                  >
                    Cancelar
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {tools.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-text-muted">
              No hay herramientas LTI configuradas.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {tools.map((t) => (
              <Card key={t.id}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h3 className="font-semibold text-text-primary">{t.name}</h3>
                        {t.active ? (
                          <Badge variant="success">Activa</Badge>
                        ) : (
                          <Badge variant="default">Inactiva</Badge>
                        )}
                      </div>
                      <p className="text-xs text-text-muted truncate">{t.launchUrl}</p>
                      <p className="text-xs text-text-muted">
                        Key: <code className="bg-bg-muted px-1 rounded">{t.consumerKey}</code> ·{' '}
                        Creada: {new Date(t.createdAt).toLocaleDateString('es')}
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Button variant="outline" size="sm" onClick={() => toggleActive(t)}>
                        {t.active ? 'Desactivar' : 'Activar'}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => startEdit(t)}>
                        Editar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => remove(t.id)}>
                        Eliminar
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
