/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FDF9FA',
        card: '#FFFFFF',
        hairline: '#F0E4E8',
        olive: {
          DEFAULT: '#B86B77',
          hover: '#9E5561',
          soft: '#F7E8EB',
          muted: '#C98A95',
        },
        rosebrand: {
          DEFAULT: '#B86B77',
          hover: '#9E5561',
          soft: '#F7E8EB',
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
