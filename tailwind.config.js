/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0E7A5F',
          light: '#E6F5F1',
          mid: '#1FAD86',
          dark: '#095443',
        },
      },
      fontFamily: {
        sans: ['DM Sans', 'Noto Sans Ethiopic', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Noto Sans Ethiopic', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
