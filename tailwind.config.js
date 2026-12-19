/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#059669', light: '#34d399', dark: '#065f46', soft: '#ecfdf5' },
        accent: '#0ea5e9',
        canvas: '#f4f8f6',
      },
      fontFamily: { sans: ['"Noto Sans KR"', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
