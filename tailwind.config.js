/** @type {import('tailwindcss').Config} */
// Design system: Deep Forest Green #10392F · Gold #F2D38B · Accent Gold #F6C75D · White · Red #A82D35
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        pine: { 950: '#082520', 900: '#0c2f27', 800: '#10392F', 700: '#164838', 600: '#1d5a46' },
        gold: { 200: '#f8e6b9', 300: '#F2D38B', 400: '#F6C75D', 500: '#d9a940', 600: '#a8802c' },
        cream: '#FFFFFF',
        berry: { 500: '#c23c45', 600: '#A82D35', 700: '#7f1f27' },
      },
      fontFamily: {
        sans: ['Pretendard Variable', 'Pretendard', 'Noto Sans KR', 'system-ui', 'sans-serif'],
        display: ['"Cinzel Decorative"', 'Cinzel', 'serif'],
        serif: ['Cinzel', 'serif'],
      },
    },
  },
  plugins: [],
}
