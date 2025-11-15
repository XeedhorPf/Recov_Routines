/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
      },
      colors: {
        brand: {
          50: '#f0f7ff',
          100: '#daecff',
          200: '#b6dbff',
          300: '#84c2ff',
          400: '#4fa5ff',
          500: '#1d87ff',
          600: '#006be6',
          700: '#0054b3',
          800: '#003b7a',
          900: '#00264d',
        },
      },
      boxShadow: {
        soft: '0 4px 12px rgba(0,0,0,0.08)',
        inset: 'inset 0 1px 2px rgba(0,0,0,0.06)',
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
};
