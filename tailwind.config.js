/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#04060a',
          900: '#070a10',
          850: '#0a0f17',
          800: '#0f1620',
          750: '#131b27',
          700: '#18212f',
          600: '#1f2a3a',
        },
        line: {
          soft: '#141b25',
          DEFAULT: '#1d2734',
          strong: '#2b394b',
        },
        mist: {
          50: '#f4f7fb',
          100: '#e5eaf2',
          200: '#c9d3e2',
          300: '#a5b1c4',
          400: '#8b98ab',
          500: '#7a8799',
          600: '#727e90',
          700: '#4a5567',
        },
        volt: {
          200: '#d6d0ff',
          300: '#b7acff',
          400: '#9d8fff',
          500: '#8474ff',
          600: '#6b58f0',
          700: '#5546c7',
        },
        mint: {
          300: '#7ff0c3',
          400: '#4ae3a2',
          500: '#2acb8b',
          600: '#1ea873',
        },
        coral: {
          300: '#ffb0b0',
          400: '#ff8a8a',
          500: '#f46969',
          600: '#cf4f4f',
        },
        amber: {
          300: '#ffe1a3',
          400: '#ffc857',
          500: '#f2b13d',
          600: '#c98c25',
        },
        sky: {
          300: '#a4ddff',
          400: '#63c7ff',
          500: '#3fb4f7',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },
      boxShadow: {
        panel:
          'inset 0 1px 0 0 rgba(255,255,255,0.035), 0 30px 70px -40px rgba(0,0,0,0.9)',
        lift: '0 18px 40px -22px rgba(0,0,0,0.85)',
        glow: '0 0 48px -10px rgba(132,116,255,0.55)',
        'glow-mint': '0 0 40px -12px rgba(74,227,162,0.45)',
      },
      animation: {
        'fade-in': 'fadeIn 220ms ease-out both',
        'rise-in': 'riseIn 320ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'pulse-soft': 'pulseSoft 2.4s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        riseIn: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
      },
    },
  },
  plugins: [],
};
