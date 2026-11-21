/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          navy: '#0f172a',
          indigo: '#1e1b4b',
        },
        quiz: {
          red: '#EF4444',
          blue: '#3B82F6',
          yellow: '#EAB308',
          green: '#10B981',
        }
      },
    },
  },
  plugins: [],
}
