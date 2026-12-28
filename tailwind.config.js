/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        merah: { DEFAULT: '#A61924', dark: '#7F1119' },
        hitam: '#151515',
        emas: { DEFAULT: '#C9A34A', light: '#E3C98A' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(21,21,21,.06), 0 8px 24px -12px rgba(21,21,21,.18)',
      },
    },
  },
  plugins: [],
}
