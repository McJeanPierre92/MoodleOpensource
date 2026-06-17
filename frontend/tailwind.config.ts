import type { Config } from 'tailwindcss';

function withOpacity(variableName: string) {
  return ({ opacityValue }: any) => {
    if (opacityValue !== undefined) {
      return `color-mix(in srgb, var(${variableName}) calc(${opacityValue} * 100%), transparent)`;
    }
    return `var(${variableName})`;
  };
}

const config: any = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: withOpacity('--primary-50'),
          100: withOpacity('--primary-100'),
          200: withOpacity('--primary-200'),
          300: withOpacity('--primary-300'),
          400: withOpacity('--primary-400'),
          500: withOpacity('--primary-500'),
          600: withOpacity('--primary-600'),
          700: withOpacity('--primary-700'),
          800: withOpacity('--primary-800'),
          900: withOpacity('--primary-900'),
        },
        accent: {
          50: withOpacity('--accent-50'),
          100: withOpacity('--accent-100'),
          300: withOpacity('--accent-300'),
          500: withOpacity('--accent-500'),
          600: withOpacity('--accent-600'),
          700: withOpacity('--accent-700'),
        },
        success: withOpacity('--success-500'),
        warning: withOpacity('--warning-500'),
        error: withOpacity('--error-500'),
        info: withOpacity('--info-500'),
        bg: {
          base: withOpacity('--bg-base'),
          subtle: withOpacity('--bg-subtle'),
          muted: withOpacity('--bg-muted'),
        },
        border: withOpacity('--border'),
        text: {
          primary: withOpacity('--text-primary'),
          secondary: withOpacity('--text-secondary'),
          muted: withOpacity('--text-muted'),
        },
      },
      fontFamily: {
        sans:    ['var(--font-ui)', 'system-ui', 'sans-serif'],
        reading: ['var(--font-reading)', 'Georgia', 'serif'],
        mono:    ['var(--font-mono)', 'monospace'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
      },
    },
  },
  plugins: [],
};

export default config;

