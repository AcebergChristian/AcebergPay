/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#050506',
        panel: '#0b0b0e',
        line: 'rgba(255,255,255,0.08)',
        fog: '#9aa0a6',
        accent: '#d8c9a3',
      },
      fontFamily: {
        serif: ['"Songti SC"', '"Noto Serif SC"', '"Source Han Serif SC"', 'Georgia', 'serif'],
        sans: ['"PingFang SC"', '"Helvetica Neue"', 'Helvetica', 'Arial', 'sans-serif'],
        mono: ['"SF Mono"', 'ui-monospace', 'Menlo', 'monospace'],
      },
      letterSpacing: { widest2: '0.35em' },
    },
  },
  plugins: [],
};