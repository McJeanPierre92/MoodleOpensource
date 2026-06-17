'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';

interface Course {
  id: string;
  fullName: string;
  shortName: string;
  _count: { enrollments: number };
}

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  memberships: Array<{ role: string; isActive: boolean }>;
}

interface Enrollment {
  id: string;
  role: string;
  status: string;
  user: { id: string; firstName: string; lastName: string; email: string };
}

export default function AdminEnrollmentsPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [newUserId, setNewUserId] = useState('');
  const [newRole, setNewRole] = useState('STUDENT');

  useEffect(() => {
    Promise.all([
      api.get<Course[]>('/courses'),
      api.get<User[]>('/users'),
    ])
      .then(([c, u]) => {
        setCourses(c);
        setUsers(u);
        if (c.length > 0) setSelectedCourse(c[0].id);
        setLoading(false);
      })
      .catch((e) => {
        if (e instanceof ApiError) console.error(e.message);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!selectedCourse) return;
    api
      .get<Enrollment[]>(`/courses/${selectedCourse}/enrollments`)
      .then(setEnrollments)
      .catch(() => setEnrollments([]));
  }, [selectedCourse]);

  const handleEnroll = async () => {
    if (!newUserId || !selectedCourse) return;
    setEnrollError(null);
    setEnrolling(true);
    try {
      await api.post(`/courses/${selectedCourse}/enrollments`, {
        userId: newUserId,
        role: newRole,
      });
      setNewUserId('');
      const list = await api.get<Enrollment[]>(`/courses/${selectedCourse}/enrollments`);
      setEnrollments(list);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setEnrollError(b?.message || e.message);
      } else {
        setEnrollError('Error al matricular');
      }
    }
    setEnrolling(false);
  };

  const handleUnenroll = async (userId: string) => {
    if (!confirm('¿Desmatricular a este usuario?')) return;
    try {
      await api.delete(`/courses/${selectedCourse}/enrollments/${userId}`);
      const list = await api.get<Enrollment[]>(`/courses/${selectedCourse}/enrollments`);
      setEnrollments(list);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setEnrollError(b?.message || e.message);
      }
    }
  };

  const handleChangeRole = async (userId: string, role: string) => {
    try {
      await api.patch(`/courses/${selectedCourse}/enrollments/${userId}`, { role });
      const list = await api.get<Enrollment[]>(`/courses/${selectedCourse}/enrollments`);
      setEnrollments(list);
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setEnrollError(b?.message || e.message);
      }
    }
  };

  const usersNotEnrolled = users.filter(
    (u) => !enrollments.some((e) => e.user.id === u.id),
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Matriculación</h1>
          <p className="text-text-muted text-sm mt-1">
            Inscribe usuarios en cursos y gestiona sus roles
          </p>
        </div>

        {enrollError && (
          <div className="bg-error/10 border border-error/20 text-error rounded-md p-3 text-sm">
            {enrollError}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Seleccionar curso</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.shortName}) — {c._count.enrollments} matriculados
                </option>
              ))}
            </Select>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Matriculados ({enrollments.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-text-muted text-center py-4">Cargando…</p>
              ) : enrollments.length === 0 ? (
                <p className="text-text-muted text-center py-4">Sin matriculados.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-bg-subtle text-text-secondary text-left">
                      <tr>
                        <th className="px-3 py-2 font-medium">Usuario</th>
                        <th className="px-3 py-2 font-medium">Rol</th>
                        <th className="px-3 py-2 font-medium">Estado</th>
                        <th className="px-3 py-2 font-medium text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {enrollments.map((e) => (
                        <tr key={e.id} className="border-t border-border">
                          <td className="px-3 py-2">
                            <p className="font-medium">{e.user.firstName} {e.user.lastName}</p>
                            <p className="text-xs text-text-muted">{e.user.email}</p>
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={e.role}
                              onChange={(ev) => handleChangeRole(e.user.id, ev.target.value)}
                              className="text-xs px-2 py-1 border border-border rounded bg-bg-base"
                            >
                              <option value="STUDENT">Estudiante</option>
                              <option value="TEACHER_ASSISTANT">Asistente</option>
                              <option value="TEACHER">Docente</option>
                              <option value="OBSERVER">Observador</option>
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={e.status === 'ACTIVE' ? 'success' : 'default'}>
                              {e.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleUnenroll(e.user.id)}
                              className="text-error hover:bg-error/10"
                            >
                              Desmatricular
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Agregar usuario</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Usuario
                </label>
                <Select value={newUserId} onChange={(e) => setNewUserId(e.target.value)}>
                  <option value="">Seleccionar…</option>
                  {usersNotEnrolled.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.firstName} {u.lastName} ({u.email})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Rol
                </label>
                <Select value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                  <option value="STUDENT">Estudiante</option>
                  <option value="TEACHER_ASSISTANT">Asistente</option>
                  <option value="TEACHER">Docente</option>
                  <option value="OBSERVER">Observador</option>
                </Select>
              </div>
              <Button
                onClick={handleEnroll}
                loading={enrolling}
                disabled={!newUserId}
                className="w-full"
              >
                Matricular
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
