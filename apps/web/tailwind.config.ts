import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#102a43',
        royal: '#1d4ed8',
      },
    },
  },
  plugins: [],
} satisfies Config
