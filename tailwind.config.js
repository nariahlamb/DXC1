/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'dungeon-black': '#0a0a0f',
        'hestia-blue': {
          50: '#e0f2fe',
          100: '#bae6fd',
          400: '#38bdf8',
          500: '#00BFFF', // Pale Blue / Deep Sky Blue
          600: '#0284c7',
          900: '#0c4a6e',
          glow: '#00BFFF',
        },
        'guild-gold': {
          50: '#fbf8f0',
          100: '#f5eeda',
          300: '#dcc9a8',
          400: '#c5a059',
          500: '#C5A059', // Dark Gold
          600: '#a37f36',
          DEFAULT: '#C5A059',
        },
        'hud-black': 'rgba(0, 0, 0, 0.6)',
        'dungeon-grey': {
          300: '#71717a',
          500: '#52525b',
          700: '#3f3f46',
          DEFAULT: '#3f3f46',
        },
        'bronze': {
          200: '#eaddc5',
          400: '#b4873d',
          900: '#5a4723',
        },
        'iron': {
          900: '#12141a',
        },
        // 新增：游戏化UI色系
        'parchment': {
          50: '#fdfbf7',
          100: '#f8f4ed',
          200: '#f0ebe0',
          300: '#e8dcc8',
          400: '#dcc9a8',
          500: '#c9b288',
          DEFAULT: '#f8f4ed',
        },
        'dungeon-stone': {
          100: '#3a3a45',
          200: '#2d2d35',
          300: '#23232a',
          400: '#1a1a20',
          500: '#15151a',
          DEFAULT: '#2d2d35',
        },
        'magic-glow': {
          blue: '#60a5fa',
          purple: '#a855f7',
          gold: '#fbbf24',
          DEFAULT: '#60a5fa',
        },
        'bronze-trim': {
          100: '#e8d4b8',
          200: '#d4b896',
          300: '#c8a773',
          400: '#cd7f32',
          500: '#b8722d',
          600: '#9a5f24',
          DEFAULT: '#cd7f32',
        },
        // Science Fantasy / HSR Palette
        'astral': {
          50: '#f0f4f8',
          100: '#d9e2ec',
          200: '#bcccdc',
          300: '#9fb3c8',
          400: '#829ab1',
          500: '#627d98', /* Base UI Grey-Blue */
          600: '#486581', 
          700: '#334e68', /* Deep Panel Bg */
          800: '#243b53', 
          900: '#102a43', /* Darkest Depth */
          950: '#0a0e14'  /* Void */
        },
        'yorha': {
          100: '#e0e0d0', /* Off-white text */
          200: '#d1d1c1',
          300: '#a5a59a', /* Disabled/Muted */
          400: '#8a8a80', 
          500: '#6e6e65', /* Borders */
          600: '#52524b',
          700: '#4b4b45',
          800: '#32322d',
          900: '#262622', /* Panel Backgrounds */
        },
        'quantum': {
          300: '#79ffe1', /* Cyan Highlight */
          400: '#22d3ee',
          500: '#0ea5e9', /* Primary Interaction */
          600: '#0284c7',
        }
      },
      fontFamily: {
        body: ['Noto Serif SC', 'serif'],
        display: ['Cinzel', 'serif'],
        ui: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      backgroundImage: {
        'halftone-blue': "radial-gradient(rgba(37, 99, 235, 0.3) 1px, transparent 1px)",
        'noise': "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.05'/%3E%3C/svg%3E\")",
        'location-banner': "linear-gradient(to right, transparent, rgba(0,0,0,0.8) 20%, rgba(0,0,0,0.8) 80%, transparent)",
      }
    },
  },
  plugins: [],
}
