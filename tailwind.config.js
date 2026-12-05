/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--rgb-bg, 253 249 250) / <alpha-value>)',
        card: '#FFFFFF',
        hairline: 'rgb(var(--rgb-hairline, 240 228 232) / <alpha-value>)',
        olive: {
          DEFAULT: 'rgb(var(--rgb-primary, 184 107 119) / <alpha-value>)',
          hover: 'rgb(var(--rgb-primary-hover, 158 85 97) / <alpha-value>)',
          soft: 'rgb(var(--rgb-badge, 247 232 235) / <alpha-value>)',
          muted: '#C98A95',
        },
        rosebrand: {
          DEFAULT: 'rgb(var(--rgb-primary, 184 107 119) / <alpha-value>)',
          hover: 'rgb(var(--rgb-primary-hover, 158 85 97) / <alpha-value>)',
          soft: 'rgb(var(--rgb-badge, 247 232 235) / <alpha-value>)',
          muted: '#C98A95',
        },
        ink: '#2D2628',
        warmgray: '#7A6B70',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        editorial:
          '0 2px 14px -2px rgba(45, 38, 40, 0.05), 0 1px 3px 0 rgba(45, 38, 40, 0.03)',
        'editorial-lg':
          '0 12px 32px -8px rgba(45, 38, 40, 0.09), 0 4px 12px -2px rgba(45, 38, 40, 0.04)',
      },
    },
  },
  plugins: [],
};
