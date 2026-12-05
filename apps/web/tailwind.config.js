/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "../../packages/shared/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cq: {
          bg: '#05091B',
          sidebar: '#070C20',
          topbar: '#080D22',
          card: '#101733',
          elevated: '#151D3B',
          purple: '#8B35FF',
          deepPurple: '#5714D5',
          blue: '#168BFF',
          cyan: '#15D5FF',
          emerald: '#00D6A0',
          amber: '#FFB323',
          orange: '#FF7136',
          text: '#F7F7FF',
          textSecondary: '#AAB2D0',
          textMuted: '#7681A5',
        },
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          navy: '#05091B',
          indigo: '#5714D5',
        },
        quiz: {
          red: '#EF4444',
          blue: '#3B82F6',
          yellow: '#EAB308',
          green: '#10B981',
        }
      },
      boxShadow: {
        'glow-purple': '0 0 25px rgba(139, 53, 255, 0.35)',
        'glow-blue': '0 0 25px rgba(22, 139, 255, 0.35)',
        'glow-emerald': '0 0 25px rgba(0, 214, 160, 0.35)',
        'glow-amber': '0 0 25px rgba(255, 179, 35, 0.35)',
        'glow-card': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
      },
      borderRadius: {
        '2.5xl': '1.25rem',
      }
    },
  },
  plugins: [],
}
