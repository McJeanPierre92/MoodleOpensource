'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { hasAnyPermission } from '@/lib/auth';

interface Sco {
  id: string;
  identifier: string;
  title: string;
  scoType: string;
  launchUrl: string;
  position: number;
}

interface ScormActivity {
  id: string;
  version: string;
  activity: { id: string; title: string; courseId: string };
  packageFile: { originalName: string; sizeBytes: string | number };
  scos: Sco[];
}

interface Tracking {
  completionStatus: string;
  scoreRaw: number | null;
  scoreMax: number | null;
  totalTimeSec: number | null;
  lastAccessedAt: string;
}

export default function ScormPlayerPage({
  params,
}: {
  params: Promise<{ id: string; activityId: string }>;
}) {
  const { id, activityId } = use(params);
  const [scorm, setScorm] = useState<ScormActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [activeScoId, setActiveScoId] = useState<string | null>(null);
  const [tracking, setTracking] = useState<Tracking | null>(null);

  const canUpload = hasAnyPermission(['scorm.upload']);

  const load = async () => {
    try {
      const data = await api.get<ScormActivity>(`/activities/${activityId}/scorm`);
      setScorm(data);
      if (data.scos.length > 0) setActiveScoId(data.scos[0].id);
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
  }, [activityId]);

  useEffect(() => {
    if (!activeScoId) return;
    api
      .get<Tracking>(`/scorm/${activityId}/tracking/${activeScoId}`)
      .then(setTracking)
      .catch(() => setTracking(null));
  }, [activeScoId, activityId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      await api.post(`/activities/${activityId}/scorm/upload`, {
        fileName: file.name,
        mimeType: file.type || 'application/zip',
        sizeBytes: file.size,
      });
      await load();
    } catch (e) {
      if (e instanceof ApiError) {
        const b = e.body as { message?: string } | null;
        setError(b?.message || e.message);
      }
    } finally {
      setUploading(false);
    }
  };

  const saveTracking = async (partial: Partial<Tracking>) => {
    if (!activeScoId) return;
    try {
      const res = await api.post<Tracking>(`/scorm/${activityId}/tracking/${activeScoId}`, {
        completionStatus: partial.completionStatus,
        scoreRaw: partial.scoreRaw,
        scoreMax: partial.scoreMax,
        totalTimeSec: partial.totalTimeSec,
      });
      setTracking(res);
    } catch (e) {
      if (e instanceof ApiError) console.error(e.message);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="text-center py-12 text-text-muted">Cargando…</div>
      </AppShell>
    );
  }

  if (!scorm) {
    return (
      <AppShell>
        <div className="max-w-2xl mx-auto space-y-4">
          <p className="text-error text-center py-12">{error || 'No se cargó el paquete SCORM'}</p>
          {canUpload && (
            <Card>
              <CardHeader>
                <CardTitle>Subir paquete SCORM</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-text-muted mb-3">
                  Sube un archivo .zip con el paquete SCORM (imsmanifest.xml).
                </p>
                <Input type="file" accept=".zip" onChange={handleUpload} disabled={uploading} />
                {uploading && <p className="text-sm text-text-muted mt-2">Subiendo…</p>}
              </CardContent>
            </Card>
          )}
        </div>
      </AppShell>
    );
  }

  const activeSco = scorm.scos.find((s) => s.id === activeScoId);

  return (
    <AppShell>
      <div className="max-w-[1600px] mx-auto space-y-4">
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Link href={`/courses/${id}`} className="hover:text-primary-600">
            Curso
          </Link>
          <span>/</span>
          <span>SCORM</span>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">
              {scorm.activity.title}
            </h1>
            <p className="text-sm text-text-muted">
              {scorm.packageFile.originalName} · Versión:{' '}
              <Badge variant="info">{scorm.version}</Badge>
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-error/10 text-error px-4 py-3 rounded-md text-sm">{error}</div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Lista de SCOs */}
          <Card>
            <CardHeader>
              <CardTitle>SCOs ({scorm.scos.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {scorm.scos.map((sco) => (
                <button
                  key={sco.id}
                  onClick={() => setActiveScoId(sco.id)}
                  className={`w-full text-left px-3 py-2 rounded text-sm transition-colors ${
                    sco.id === activeScoId
                      ? 'bg-primary-50 text-primary-700 font-medium'
                      : 'hover:bg-bg-subtle text-text-secondary'
                  }`}
                >
                  {sco.position + 1}. {sco.title}
                  <Badge variant="default" className="ml-2">
                    {sco.scoType}
                  </Badge>
                </button>
              ))}
            </CardContent>
          </Card>

          {/* Player + tracking */}
          <div className="lg:col-span-3 space-y-4">
            <Card>
              <CardContent className="p-0">
                <div className="aspect-video bg-bg-muted flex items-center justify-center text-text-muted rounded-t-md">
                  <div className="text-center">
                    <p className="text-2xl mb-2">🎮</p>
                    <p className="font-medium">{activeSco?.title || 'Selecciona un SCO'}</p>
                    <p className="text-xs mt-1">launchUrl: {activeSco?.launchUrl}</p>
                    <p className="text-xs italic mt-2 max-w-md">
                      En producción, esto sería un iframe con el contenido SCORM y un
                      bridge de API para reportar tracking.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {activeSco && (
              <Card>
                <CardHeader>
                  <CardTitle>Tracking manual (simula el bridge SCORM)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {tracking && (
                    <div className="bg-bg-muted px-3 py-2 rounded text-xs space-y-1">
                      <p>
                        <strong>Estado actual:</strong> {tracking.completionStatus}
                      </p>
                      {tracking.scoreRaw !== null && (
                        <p>
                          <strong>Score:</strong> {tracking.scoreRaw} / {tracking.scoreMax}
                        </p>
                      )}
                      {tracking.totalTimeSec !== null && (
                        <p>
                          <strong>Tiempo:</strong> {tracking.totalTimeSec}s
                        </p>
                      )}
                      <p className="text-text-muted">
                        Última vez: {new Date(tracking.lastAccessedAt).toLocaleString('es')}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="primary" onClick={() => saveTracking({ completionStatus: 'COMPLETED' })}>
                      Marcar completado
                    </Button>
                    <Button size="sm" variant="success" onClick={() => saveTracking({ completionStatus: 'PASSED' })}>
                      Marcar aprobado
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => saveTracking({ completionStatus: 'FAILED' })}>
                      Marcar reprobado
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => saveTracking({ scoreRaw: 85, scoreMax: 100 })}>
                      Simular score 85/100
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
