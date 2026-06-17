'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { Eye, EyeOff, LogIn, ArrowLeft } from 'lucide-react';

export default function LoginPage() {
  const { login, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('admin@moodle-opensource.local');
  const [password, setPassword] = useState('Admin123!');
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(email, password);
      router.push('/dashboard');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error de inicio de sesión');
    }
  };

  return (
    <div className="min-h-screen flex bg-bg-base text-text-primary transition-colors duration-200">
      {/* Left: decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-bg-muted via-bg-base to-bg-muted border-r border-border/80 items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-accent-500/10 blur-[120px] pointer-events-none" />
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none" />
        
        <div className="relative text-center px-12 space-y-8 animate-fade-in-up max-w-lg">
          <div className="w-20 h-20 rounded-[24px] bg-gradient-to-tr from-accent-500 to-indigo-600 flex items-center justify-center text-white font-black text-3xl mx-auto shadow-xl shadow-accent-500/20">
            M
          </div>
          <div className="space-y-3">
            <h1 className="text-4xl font-extrabold text-white tracking-tight leading-tight font-sans">
              Moodle <span className="premium-gradient-text">OpenSource</span>
            </h1>
            <p className="text-base text-slate-300 font-medium">
              Un entorno de aprendizaje seguro, intuitivo y adaptado al futuro.
            </p>
          </div>
          <div className="flex gap-2 justify-center pt-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-bold text-slate-300 backdrop-blur-md shadow-sm">
              <span className="w-2 h-2 rounded-full bg-success" /> Seguro
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-bold text-slate-300 backdrop-blur-md shadow-sm">
              <span className="w-2 h-2 rounded-full bg-info" /> Eficiente
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-bold text-slate-300 backdrop-blur-md shadow-sm">
              <span className="w-2 h-2 rounded-full bg-accent-500" /> Flexible
            </span>
          </div>
        </div>
      </div>

      {/* Right: login form */}
      <div className="flex-1 flex items-center justify-center px-6 sm:px-8 lg:px-16 bg-bg-base/60 backdrop-blur-md">
        <div className="w-full max-w-md space-y-8 animate-fade-in-up">
          <div className="text-center lg:text-left">
            <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-secondary hover:text-accent-500 mb-6 transition-colors group">
              <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" /> Volver al inicio
            </Link>
            <h2 className="text-3xl font-extrabold text-text-primary tracking-tight">Bienvenido de nuevo</h2>
            <p className="text-text-muted mt-2 font-medium">Ingresa tus credenciales para acceder a la plataforma</p>
          </div>

          <form onSubmit={onSubmit} className="space-y-6">
            <div className="space-y-2">
              <label htmlFor="email" className="block text-sm font-bold text-text-secondary">
                Correo electrónico
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 border border-border/80 rounded-xl bg-bg-base text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent-500/20 focus:border-accent-500 transition-all font-sans font-medium"
                placeholder="ejemplo@moodle.com"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-bold text-text-secondary">
                  Contraseña
                </label>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 pr-12 border border-border/80 rounded-xl bg-bg-base text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent-500/20 focus:border-accent-500 transition-all font-sans font-medium"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary p-2 transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-4 bg-error/5 border border-error/20 rounded-xl text-sm text-error flex items-center gap-2.5 animate-fade-in font-medium">
                <span className="w-2 h-2 rounded-full bg-error flex-shrink-0 animate-ping" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-accent-500 to-indigo-600 hover:from-accent-600 hover:to-indigo-700 text-white font-bold py-3.5 px-4 rounded-xl transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-md shadow-accent-500/15 hover:shadow-lg hover:shadow-accent-500/25 hover:-translate-y-0.5"
            >
              {loading ? (
                <>
                  <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Iniciando sesión...</span>
                </>
              ) : (
                <>
                  <LogIn size={18} />
                  <span>Iniciar sesión</span>
                </>
              )}
            </button>
          </form>

          <div className="p-5 bg-bg-subtle/80 border border-border rounded-2xl shadow-sm">
            <p className="text-xs font-bold text-text-secondary mb-3.5 uppercase tracking-wider">Credenciales de Acceso Demo</p>
            <div className="space-y-2.5 text-xs text-text-muted">
              <div className="flex justify-between items-center py-0.5 border-b border-border/50">
                <span className="font-semibold text-text-secondary">Administrador:</span>
                <span className="font-mono bg-bg-base px-2 py-0.5 rounded border border-border/85 text-[10px] text-text-primary font-bold">admin@moodle-opensource.local / Admin123!</span>
              </div>
              <div className="flex justify-between items-center py-0.5 border-b border-border/50">
                <span className="font-semibold text-text-secondary">Docente:</span>
                <span className="font-mono bg-bg-base px-2 py-0.5 rounded border border-border/85 text-[10px] text-text-primary font-bold">maria.lopez@moodle-opensource.local / Teacher123!</span>
              </div>
              <div className="flex justify-between items-center py-0.5">
                <span className="font-semibold text-text-secondary">Estudiante:</span>
                <span className="font-mono bg-bg-base px-2 py-0.5 rounded border border-border/85 text-[10px] text-text-primary font-bold">juan.perez@moodle-opensource.local / Student123!</span>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}