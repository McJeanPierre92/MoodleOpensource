import { Inter, Source_Serif_4, JetBrains_Mono } from 'next/font/google';

export const fontUI = Inter({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
});

export const fontReading = Source_Serif_4({
  subsets: ['latin'],
  variable: '--font-reading',
  display: 'swap',
});

export const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});
