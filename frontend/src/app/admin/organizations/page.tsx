'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface Organization {
  id: string;
  name: string;
  slug: string;
  domain: string | null;
  isActive: boolean;
  createdAt: string;
}

export default function AdminOrganizationsPage() {
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [error, setError] = useState<string | null>(null);

  const canView = hasAnyPermission(['org.view_reports', 'org.manage']);

  useEffect(() => {
    if (!canView) return;
    api
      .get<Organization[]>('/organizations')
      .then(setOrgs)
      .catch((e) => {
        if (e instanceof ApiError) {
          const b = e.body as { message?: string } | null;
          setError(b?.message || e.message);
        }
      });
  }, [canView]);

  if (!canView) {
    return (
      <AppShell>
        <div className="text-center py-12 text-error">
          No tienes permisos para ver organizaciones
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-text-primary">Organizaciones</h1>
          <p className="text-text-muted text-sm mt-1">
            {orgs.length} organizaciones registradas
          </p>
        </div>

        {error && (
          <div className="bg-error/10 border border-error/20 text-error rounded-md p-3 text-sm">
            {error}
          </div>
        )}

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-bg-subtle text-text-secondary text-left">
                <tr>
                  <th className="px-4 py-3 font-medium">Nombre</th>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Dominio</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {orgs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-12 text-center text-text-muted">
                      Sin organizaciones.
                    </td>
                  </tr>
                ) : (
                  orgs.map((o) => (
                    <tr key={o.id} className="border-t border-border hover:bg-bg-subtle">
                      <td className="px-4 py-3 font-medium">{o.name}</td>
                      <td className="px-4 py-3 font-mono text-xs">/{o.slug}</td>
                      <td className="px-4 py-3 text-text-secondary">
                        {o.domain || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={o.isActive ? 'success' : 'default'}>
                          {o.isActive ? 'Activa' : 'Inactiva'}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <p className="text-center">
          <Link href="/dashboard" className="text-sm text-primary-600 hover:underline">
            ← Volver al panel
          </Link>
        </p>
      </div>
    </AppShell>
  );
}
