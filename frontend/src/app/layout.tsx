import type { Metadata } from 'next';
import { fontUI, fontReading, fontMono } from './fonts';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';
import { ThemeProvider } from '@/lib/theme-context';

export const metadata: Metadata = {
  title: 'Moodle OpenSource',
  description: 'Aprendizaje abierto, accesible y sin límites',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${fontUI.variable} ${fontReading.variable} ${fontMono.variable}`}
    >
      <body className="font-sans bg-bg-base text-text-primary antialiased">
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
