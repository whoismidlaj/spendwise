import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: 'rgb(var(--accent-rgb) / <alpha-value>)', hover: 'rgb(var(--accent-strong-rgb) / <alpha-value>)', light: 'rgb(var(--accent-soft-rgb) / <alpha-value>)' },
        success: 'rgb(var(--success-rgb) / <alpha-value>)',
        warning: 'rgb(var(--warning-rgb) / <alpha-value>)',
        danger: 'rgb(var(--danger-rgb) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--canvas-rgb) / <alpha-value>)',
          card: 'rgb(var(--surface-rgb) / <alpha-value>)',
          raised: 'rgb(var(--surface-raised-rgb) / <alpha-value>)',
          offset: 'rgb(var(--surface-subtle-rgb) / <alpha-value>)',
        },
        border: 'rgb(var(--line-rgb) / <alpha-value>)',
        info: 'rgb(var(--info-rgb) / <alpha-value>)',
        gray: { 400: 'rgb(var(--text-muted-rgb) / <alpha-value>)', 500: 'rgb(var(--text-secondary-rgb) / <alpha-value>)', 600: 'rgb(var(--text-secondary-rgb) / <alpha-value>)', 700: 'rgb(var(--text-primary-rgb) / <alpha-value>)', 900: 'rgb(var(--text-primary-rgb) / <alpha-value>)' },
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
}

export default config
