/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        base: { DEFAULT: '#0e0d14', deep: '#0a0910' },
        panel: '#15131d',
        panel2: '#1b1826',
        edge: '#2b2838',
        accent: { DEFAULT: '#8b5cf6', bright: '#a78bfa', dim: '#6d4fc4' },
        swatch: { light: '#2c2a36', dark: '#242230' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
