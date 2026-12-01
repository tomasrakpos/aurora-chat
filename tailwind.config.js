/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          bg: 'rgb(var(--bg) / <alpha-value>)',
          sidebar: 'rgb(var(--sidebar) / <alpha-value>)',
          surface: 'rgb(var(--surface) / <alpha-value>)',
          elevated: 'rgb(var(--elevated) / <alpha-value>)',
          border: 'rgb(var(--border) / <alpha-value>)',
          text: 'rgb(var(--text) / <alpha-value>)',
          secondary: 'rgb(var(--secondary) / <alpha-value>)',
          muted: 'rgb(var(--muted) / <alpha-value>)',
          accent: 'rgb(var(--accent) / <alpha-value>)',
          'accent-fg': 'rgb(var(--accent-fg) / <alpha-value>)',
          danger: 'rgb(var(--danger) / <alpha-value>)',
          success: 'rgb(var(--success) / <alpha-value>)',
          gold: {
            DEFAULT: 'rgb(var(--gold) / <alpha-value>)',
            strong: 'rgb(var(--gold-strong) / <alpha-value>)'
          }
        }
      },
      fontFamily: {
        sans: ['Inter', 'Vazirmatn', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'ui-serif', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace']
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem'
      },
      boxShadow: {
        panel: '0 8px 32px rgba(0,0,0,0.35)',
        pop: '0 12px 40px rgba(0,0,0,0.45)'
      },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(6px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        pulse2: { '0%,100%': { opacity: '0.4' }, '50%': { opacity: '1' } }
      },
      animation: {
        'fade-up': 'fade-up 0.35s ease both',
        shimmer: 'shimmer 1.6s infinite linear',
        pulse2: 'pulse2 1.4s ease-in-out infinite'
      }
    }
  },
  plugins: []
};
