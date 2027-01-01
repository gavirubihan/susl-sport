/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fbf4f5',
          100: '#f6e5e8',
          200: '#eed0d5',
          300: '#e0adb6',
          400: '#cd7f8e',
          500: '#b64b5b',
          600: '#9b3242',
          700: '#7a1e2b',
          800: '#671c26',
          900: '#581b24',
          950: '#320b12',
          DEFAULT: '#7a1e2b',
        },
        maroon: {
          DEFAULT: '#7a1e2b',
          dark: '#621722',
          soft: '#fbf4f5',
          line: '#ead2d6',
        },
        surface: {
          DEFAULT: '#f8fafc',
          raised: '#ffffff',
          dark: '#162033',
          'dark-raised': '#111b2d',
        },
        ink: {
          DEFAULT: '#0f172a',
          dark: '#f8fafc',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['var(--font-plus-jakarta)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        xl: '12px',
      },
    },
  },
  plugins: [],
}
