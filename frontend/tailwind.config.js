/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'monospace'],
        body:    ['"DM Sans"', 'sans-serif'],
      },
      colors: {
        surface:       '#07080f',
        panel:         '#0e0f1c',
        card:          '#131424',
        border:        '#1c1d30',
        accent:        '#4f6ef7',
        'accent-lite': '#7b94ff',
        muted:         '#3d3f5e',
        text:          '#dde1f5',
        'text-dim':    '#7b7fa0',
      },
      animation: {
        'fade-up':   'fadeUp 0.45s cubic-bezier(0.16,1,0.3,1) both',
        'pulse-dot': 'pulseDot 1.4s ease-in-out infinite',
        shimmer:     'shimmer 1.8s linear infinite',
        'spin-slow': 'spin 6s linear infinite',
      },
      keyframes: {
        fadeUp:   { from:{ opacity:0, transform:'translateY(14px)' }, to:{ opacity:1, transform:'translateY(0)' } },
        pulseDot: { '0%,100%':{ opacity:1 }, '50%':{ opacity:.3 } },
        shimmer:  { from:{ backgroundPosition:'-200% 0' }, to:{ backgroundPosition:'200% 0' } },
      },
    },
  },
  plugins: [],
}
