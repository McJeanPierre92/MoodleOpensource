'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useTheme } from '@/lib/theme-context';
import { ArrowRight, Sun, Moon, BookOpen, Users, BarChart3, GraduationCap, Award, ShieldAlert } from 'lucide-react';

export default function Home() {
  const { state } = useAuth();
  const { theme, toggle: toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <main className="min-h-screen bg-bg-base text-text-primary transition-colors duration-200">
      {/* Header / Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-border bg-bg-base/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary-600 flex items-center justify-center text-white font-bold text-lg shadow-md shadow-primary-500/20">
              M
            </div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-primary-600 to-primary-500 bg-clip-text text-transparent">
              Moodle <span className="text-text-primary">OpenSource</span>
            </span>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-xl border border-border hover:bg-bg-subtle text-text-secondary hover:text-text-primary transition-all"
              title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {mounted && (
              state?.user ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm shadow-sm transition-all"
                >
                  Mi Panel
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm shadow-sm transition-all"
                >
                  Iniciar sesión
                </Link>
              )
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-24 lg:py-36 border-b border-border/40">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(37,99,235,0.08),transparent_50%),radial-gradient(circle_at_80%_60%,rgba(99,102,241,0.05),transparent_45%)]" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-primary-500/10 blur-[120px] rounded-full -z-10 pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-primary-500/10 dark:bg-primary-500/20 border border-primary-500/20 text-primary-600 dark:text-primary-400 rounded-full text-xs font-bold uppercase tracking-wider mb-8 animate-fade-in-up shadow-sm">
            <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse" />
            LMS Corporativo y Educativo de Nueva Generación
          </div>
 
          <h1 className="text-4xl sm:text-7xl font-extrabold text-text-primary tracking-tight max-w-4xl mx-auto leading-[1.15] mb-8 animate-fade-in-up">
            El aprendizaje abierto <br />
            <span className="premium-gradient-text">
              sin barreras ni límites
            </span>
          </h1>
 
          <p className="text-lg sm:text-xl text-text-secondary max-w-2xl mx-auto mb-12 leading-relaxed animate-fade-in-up font-medium">
            Una plataforma de aprendizaje potente, robusta y completamente modular. 
            Diseñada para potenciar el crecimiento académico y profesional de estudiantes y equipos.
          </p>
 
          <div className="flex gap-4 justify-center flex-wrap mb-20 animate-fade-in-up">
            {mounted && state?.user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-7 py-4 rounded-xl bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 text-white font-bold shadow-lg shadow-primary-500/20 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary-500/30"
              >
                Acceder al Panel <ArrowRight size={18} />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-7 py-4 rounded-xl bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 text-white font-bold shadow-lg shadow-primary-500/20 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary-500/30"
                >
                  Comenzar ahora <ArrowRight size={18} />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-7 py-4 rounded-xl border border-border hover:bg-bg-subtle text-text-primary font-bold transition-all hover:-translate-y-0.5 shadow-sm"
                >
                  Explorar Demo
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
 
      {/* Features Grid */}
      <section className="py-24 bg-bg-subtle/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-20">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-text-primary">
              Capacidades Avanzadas del LMS
            </h2>
            <p className="text-text-muted mt-4 text-base sm:text-lg font-medium">
              Todo lo que necesitas para impartir, gestionar y evaluar conocimientos en un entorno moderno e interactivo.
            </p>
          </div>
 
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                icon: BookOpen,
                title: 'Formatos de Curso Dinámicos',
                desc: 'Organiza el contenido a través de temas visuales, lecciones estructuradas paso a paso, calendarios semanales o comunidades de aprendizaje social.',
              },
              {
                icon: Users,
                title: 'Estructura Multi-Tenant',
                desc: 'Administra múltiples organizaciones aisladas bajo una misma plataforma. Asigna roles y permisos precisos mediante un potente motor de control de acceso.',
              },
              {
                icon: BarChart3,
                title: 'Evaluaciones y Gradebook',
                desc: 'Herramientas de evaluación continua con cuestionarios autocalificables, libro de calificaciones multinivel con cálculos ponderados avanzados y estadísticas detalladas.',
              },
              {
                icon: GraduationCap,
                title: 'Actividades de Aprendizaje',
                desc: 'Facilita la entrega de tareas físicas y digitales, foros de debate dinámicos con hilos anidados y seguimiento automático de completitud.',
              },
              {
                icon: Award,
                title: 'Compatibilidad Global',
                desc: 'Integra fácilmente actividades multimedia empaquetadas en formato estándar SCORM y conecta herramientas externas compatibles con el estándar LTI.',
              },
              {
                icon: ShieldAlert,
                title: 'Auditoría e Historial',
                desc: 'Registro completo de auditoría para administradores que almacena cambios detallados y reportes institucionales listos para análisis en tiempo real.',
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="p-8 rounded-2xl bg-bg-base border border-border/85 shadow-sm hover:shadow-xl hover:border-primary-500/40 transition-all duration-300 group hover:-translate-y-1"
              >
                <div className="w-12 h-12 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center mb-6 group-hover:bg-gradient-to-tr group-hover:from-primary-600 group-hover:to-indigo-600 group-hover:text-white transition-all duration-300 shadow-sm">
                  <Icon size={22} />
                </div>
                <h3 className="text-lg font-bold text-text-primary mb-3 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">{title}</h3>
                <p className="text-sm text-text-muted leading-relaxed font-medium">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* Footer */}
      <footer className="border-t border-border py-8 bg-bg-base">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-xs text-text-muted">
          <p>© {new Date().getFullYear()} Moodle OpenSource. Plataforma modular de código abierto.</p>
        </div>
      </footer>
    </main>
  );
}