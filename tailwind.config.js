/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F7F5F0',
        card: '#FFFFFF',
        hairline: '#EAE6DF',
        olive: {
          DEFAULT: '#5D6B42',
          hover: '#4A5634',
          soft: '#EEF1E8',
          muted: '#7B8762',
        },
        ink: '#2C2C2A',
        warmgray: '#7A766E',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        editorial: '0 2px 14px -2px rgba(44, 44, 42, 0.05), 0 1px 3px 0 rgba(44, 44, 42, 0.03)',
        'editorial-lg': '0 12px 32px -8px rgba(44, 44, 42, 0.08), 0 4px 12px -2px rgba(44, 44, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
