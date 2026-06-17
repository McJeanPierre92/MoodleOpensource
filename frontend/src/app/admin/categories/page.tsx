'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface Category {
  id: string;
  name: string;
  description: string | null;
  parentId: string | null;
  position: number;
  isVisible: boolean;
  _count?: { courses: number; children: number };
}

interface TreeNode extends Category {
  children: TreeNode[];
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', parentId: '' });

  const canManage = hasAnyPermission(['category.manage']);

  const load = async () => {
    try {
      const [list, t] = await Promise.all([
        api.get<Category[]>('/categories'),
        api.get<TreeNode[]>('/categories/tree'),
      ]);
      setCategories(list);
      setTree(t);
      setLoading(false);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body: any = { name: form.name, description: form.description || undefined };
      if (form.parentId) body.parentId = form.parentId;
      await api.post('/categories', body);
      setForm({ name: '', description: '', parentId: '' });
      setCreating(false);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  const onDelete = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar la categoría "${name}"?`)) return;
    try {
      await api.delete(`/categories/${id}`);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  // Render árbol recursivo
  const renderNode = (node: TreeNode, depth = 0) => (
    <div key={node.id} className="border-l-2 border-border" style={{ marginLeft: depth * 20 }}>
      <div className="flex items-center gap-2 py-2 px-3 hover:bg-bg-subtle rounded-r-md group">
        <span className="text-text-muted text-xs font-mono w-6">{depth > 0 ? '└─' : ''}</span>
        <span className="font-medium text-text-primary">{node.name}</span>
        {node.description && (
          <span className="text-xs text-text-muted truncate max-w-md">
            — {node.description}
          </span>
        )}
        <div className="flex-1" />
        <Badge variant="primary">{node._count?.courses || 0} cursos</Badge>
        {node._count?.children ? (
          <Badge variant="info">{node._count.children} sub</Badge>
        ) : null}
        {canManage && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(node.id, node.name)}
            className="opacity-0 group-hover:opacity-100 text-error"
          >
            Eliminar
          </Button>
        )}
      </div>
      {node.children.map((c) => renderNode(c, depth + 1))}
    </div>
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Categorías de cursos</h1>
            <p className="text-text-muted text-sm mt-1">
              Organiza los cursos en una jerarquía de categorías
            </p>
          </div>
          {canManage && (
            <Button onClick={() => setCreating((c) => !c)}>
              {creating ? 'Cancelar' : '+ Nueva categoría'}
            </Button>
          )}
        </div>

        {error && (
          <div className="bg-error/10 border border-error/20 text-error rounded-md p-3 text-sm">
            {error}
          </div>
        )}

        {creating && (
          <Card>
            <CardHeader>
              <CardTitle>Crear categoría</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={onCreate} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Nombre *
                  </label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ingeniería"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Categoría padre
                  </label>
                  <select
                    value={form.parentId}
                    onChange={(e) => setForm({ ...form, parentId: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-border rounded-md bg-bg-base"
                  >
                    <option value="">(ninguna — raíz)</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Descripción
                  </label>
                  <Textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Descripción opcional…"
                  />
                </div>
                <div className="md:col-span-2 flex gap-2 justify-end">
                  <Button type="submit">Crear</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Vista jerárquica</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-text-muted text-center py-4">Cargando…</p>
              ) : tree.length === 0 ? (
                <p className="text-text-muted text-center py-4">Sin categorías.</p>
              ) : (
                <div className="space-y-1">{tree.map((n) => renderNode(n))}</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Lista plana</CardTitle>
            </CardHeader>
            <CardContent>
              {categories.length === 0 ? (
                <p className="text-text-muted text-center py-4">Sin categorías.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {categories.map((c) => (
                    <li key={c.id} className="py-2 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{c.name}</p>
                        {c.description && (
                          <p className="text-xs text-text-muted">{c.description}</p>
                        )}
                      </div>
                      <Badge variant={c.isVisible ? 'success' : 'default'}>
                        {c.isVisible ? 'Visible' : 'Oculta'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
