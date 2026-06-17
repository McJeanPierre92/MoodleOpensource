'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  memberships: Array<{ role: string; isActive: boolean }>;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    password: '',
    role: 'STUDENT' as 'ADMIN' | 'TEACHER' | 'TEACHER_ASSISTANT' | 'MANAGER' | 'STUDENT',
  });

  const canManage = hasAnyPermission(['user.create']);

  const load = async () => {
    try {
      const data = await api.get<AdminUser[]>('/users');
      setUsers(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar usuarios');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/users', form);
      setForm({ email: '', firstName: '', lastName: '', password: '', role: 'STUDENT' });
      setCreating(false);
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const body = e.body as { message?: string } | null;
        setError(body?.message || e.message);
      } else {
        setError(e instanceof Error ? e.message : 'Error');
      }
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold text-text-primary">Gestión de usuarios</h1>
            <p className="text-text-muted text-sm mt-1">
              {users.length} usuarios en la organización
            </p>
          </div>
          {canManage && (
            <Button onClick={() => setCreating((c) => !c)}>
              {creating ? 'Cancelar' : '+ Nuevo usuario'}
            </Button>
          )}
        </div>

        {error && (
          <div className="bg-error/10 border border-error/20 text-error rounded-md p-3 text-sm">
            {error}
          </div>
        )}

        {canManage && creating && (
          <Card>
            <CardHeader>
              <CardTitle>Crear nuevo usuario</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={onCreate} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input
                  required
                  type="email"
                  placeholder="email@ejemplo.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                <Input
                  required
                  type="text"
                  placeholder="Nombre"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                />
                <Input
                  required
                  type="text"
                  placeholder="Apellido"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                />
                <Input
                  required
                  type="password"
                  placeholder="Contraseña (mín. 6)"
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <Select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as typeof form.role })}
                >
                  <option value="STUDENT">Estudiante</option>
                  <option value="TEACHER_ASSISTANT">Asistente</option>
                  <option value="TEACHER">Docente</option>
                  <option value="MANAGER">Gestor</option>
                  <option value="ADMIN">Admin</option>
                </Select>
                <div className="md:col-span-2 flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={() => setCreating(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit">Crear usuario</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-bg-subtle text-text-secondary text-left">
                <tr>
                  <th className="px-4 py-3 font-medium">Nombre</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Rol</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-12 text-center text-text-muted">
                      Sin usuarios.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="border-t border-border hover:bg-bg-subtle">
                      <td className="px-4 py-3 font-medium">
                        {u.firstName} {u.lastName}
                      </td>
                      <td className="px-4 py-3 text-text-secondary">{u.email}</td>
                      <td className="px-4 py-3">
                        <Badge variant="primary">{u.memberships[0]?.role || '—'}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={u.status === 'ACTIVE' ? 'success' : 'default'}>
                          {u.status}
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
