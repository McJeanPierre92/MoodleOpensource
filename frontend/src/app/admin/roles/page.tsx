'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface Permission {
  id: string;
  codename: string;
  description: string | null;
}

interface Role {
  id: string;
  name: string;
  isSystem: boolean;
  rolePermissions: Array<{ permission: { codename: string } }>;
  _count: { userRoles: number };
}

export default function AdminRolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [perms, setPerms] = useState<Permission[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const canView = hasAnyPermission(['user.read']);

  const load = async () => {
    try {
      const [r, p] = await Promise.all([
        api.get<Role[]>('/rbac/roles'),
        api.get<Permission[]>('/rbac/permissions'),
      ]);
      setRoles(r);
      setPerms(p);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    }
  };

  useEffect(() => {
    if (canView) load();
  }, [canView]);

  if (!canView) {
    return (
      <AppShell>
        <div className="text-center py-12 text-error">
          No tienes permisos para ver roles
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-text-primary">Roles y permisos</h1>
          <p className="text-text-muted text-sm mt-1">
            {roles.length} roles · {perms.length} permisos definidos
          </p>
        </div>

        {error && (
          <div className="bg-error/10 border border-error/20 text-error rounded-md p-3 text-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-lg font-semibold text-text-primary">Roles del sistema</h2>
            {roles.map((r) => {
              const isExpanded = expanded[r.id] ?? false;
              return (
                <Card key={r.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2">
                        {r.name}
                        {r.isSystem && (
                          <Badge variant="info" className="text-[10px]">
                            Sistema
                          </Badge>
                        )}
                      </CardTitle>
                      <Badge variant="primary">{r._count.userRoles} usuarios</Badge>
                    </div>
                    <p className="text-xs text-text-muted mt-1">
                      {r.rolePermissions.length} permisos asignados
                    </p>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setExpanded((e) => ({ ...e, [r.id]: !isExpanded }))
                      }
                    >
                      {isExpanded ? 'Ocultar permisos' : 'Ver permisos'}
                    </Button>
                    {isExpanded && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {r.rolePermissions.map((rp) => (
                          <code
                            key={rp.permission.codename}
                            className="text-[10px] px-2 py-0.5 bg-bg-subtle border border-border rounded font-mono"
                          >
                            {rp.permission.codename}
                          </code>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div>
            <h2 className="text-lg font-semibold text-text-primary mb-3">
              Catálogo de permisos
            </h2>
            <Card>
              <CardContent className="p-3 max-h-[600px] overflow-y-auto">
                <div className="space-y-2">
                  {perms.map((p) => (
                    <div key={p.id} className="border-b border-border pb-2 last:border-0">
                      <code className="text-xs font-mono text-primary-600">
                        {p.codename}
                      </code>
                      {p.description && (
                        <p className="text-xs text-text-muted mt-0.5">
                          {p.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <p className="text-center">
          <Link href="/dashboard" className="text-sm text-primary-600 hover:underline">
            ← Volver al panel
          </Link>
        </p>
      </div>
    </AppShell>
  );
}
