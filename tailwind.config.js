/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0B1B3F',
          50: '#EEF2FB',
          100: '#D8E1F5',
          200: '#A9BBE4',
          600: '#2E4A8F',
          700: '#203468',
          800: '#16275A',
          900: '#0B1B3F',
        },
        brand: {
          DEFAULT: '#F5B301',
          600: '#D89C00',
          700: '#B38200',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(11,27,63,0.08), 0 4px 14px rgba(11,27,63,0.06)',
      },
    },
  },
  plugins: [],
};
