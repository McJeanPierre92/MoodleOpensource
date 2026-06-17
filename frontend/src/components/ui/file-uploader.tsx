'use client';

import { useState, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { api } from '@/lib/api';

interface UploadedFile {
  fileId: string;
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  objectPath: string;
}

interface FileUploaderProps {
  bucket?: string;
  onUploaded?: (file: UploadedFile) => void;
  accept?: string;
  maxSizeMb?: number;
  multiple?: boolean;
  className?: string;
}

export function FileUploader({
  bucket = 'lms-files',
  onUploaded,
  accept,
  maxSizeMb = 100,
  multiple = false,
  className,
}: FileUploaderProps) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = useCallback(
    async (file: File) => {
      if (file.size > maxSizeMb * 1024 * 1024) {
        setError(`Archivo excede ${maxSizeMb}MB`);
        return;
      }
      setUploading(true);
      setError(null);
      setProgress(10);

      try {
        // 1. Solicitar URL presignada
        const { fileId, uploadUrl } = await api.post<{
          fileId: string;
          uploadUrl: string;
        }>('/files/upload/request', {
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          bucket,
        });
        setProgress(30);

        // 2. Subir el archivo al storage
        //    - URL interna (filesystem): PUT a endpoint interno del backend
        //    - URL presigned (minio): PUT directo
        //    El api.ts adjunta automáticamente el Authorization header, pero
        //    como la URL puede ser absoluta (minio) o relativa (/api/...), la
        //    usamos tal cual. El backend ya validará el token si lo necesita.
        const isInternal = uploadUrl.startsWith('/api/');
        const targetUrl = isInternal
          ? `${typeof window !== 'undefined' ? window.location.origin : ''}${uploadUrl}`
          : uploadUrl;

        // Para URL interna, el api.ts no inyecta el header — lo hacemos manual
        // Para URL presigned externa (minio), el header Content-Type es suficiente
        const headers: Record<string, string> = {
          'Content-Type': file.type || 'application/octet-stream',
        };
        if (isInternal) {
          // Necesitamos enviar el JWT manualmente porque fetch directo no
          // pasa por el api.ts. Leemos el token del localStorage (donde
          // el auth store lo persiste).
          const authToken =
            typeof window !== 'undefined'
              ? JSON.parse(localStorage.getItem('moodle_opensource_auth') || '{}')?.accessToken
              : null;
          if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
        }

        const res = await fetch(targetUrl, {
          method: 'PUT',
          headers,
          body: file,
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          throw new Error(
            `Upload falló (${res.status} ${res.statusText})${errText ? `: ${errText.slice(0, 200)}` : ''}`,
          );
        }
        setProgress(70);

        // 3. Confirmar upload
        await api.post(`/files/${fileId}/confirm`);
        setProgress(100);

        onUploaded?.({
          fileId,
          fileName: file.name,
          sizeBytes: file.size,
          mimeType: file.type || 'application/octet-stream',
          objectPath: '',
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error al subir');
      } finally {
        setUploading(false);
        setTimeout(() => setProgress(0), 1500);
      }
    },
    [bucket, maxSizeMb, onUploaded],
  );

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    if (multiple) {
      Array.from(files).forEach(uploadFile);
    } else {
      uploadFile(files[0]);
    }
  };

  return (
    <div className={cn('space-y-2', className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
          dragging
            ? 'border-primary-500 bg-primary-50'
            : 'border-border hover:border-primary-300 hover:bg-bg-subtle',
          uploading && 'pointer-events-none opacity-60',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="text-4xl mb-2">📎</div>
        {uploading ? (
          <div>
            <p className="text-sm font-medium text-text-primary">Subiendo…</p>
            <div className="mt-3 w-full bg-bg-muted rounded-full h-2 overflow-hidden">
              <div
                className="h-full bg-primary-500 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-text-muted mt-1">{progress}%</p>
          </div>
        ) : (
          <>
            <p className="text-sm font-medium text-text-primary">
              Arrastra un archivo aquí o haz clic para seleccionar
            </p>
            <p className="text-xs text-text-muted mt-1">
              Máximo {maxSizeMb}MB
            </p>
          </>
        )}
      </div>
      {error && (
        <div className="bg-error/10 border border-error/20 text-error rounded-md p-2 text-sm">
          {error}
        </div>
      )}
    </div>
  );
}
