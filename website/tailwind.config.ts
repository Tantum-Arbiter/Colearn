import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#3B82F6',
          dark: '#1E3A8A',
          light: '#4ECDC4',
        },
        brand: {
          deepBlue: '#1E3A8A',
          blue: '#3B82F6',
          teal: '#4ECDC4',
          text: '#2E3D4F',
          background: '#FDFAF2',
        },
        night: {
          DEFAULT: '#1E1B4B',
          deep: '#171A3D',
        },
        cream: {
          DEFAULT: '#FDFAF2',
          deep: '#F6F0E2',
        },
        ink: {
          DEFAULT: '#2E3D4F',
          soft: '#5A6B7D',
        },
        poster: {
          cream: '#FDF6ED',
          mint: '#E8F4EC',
          lilac: '#EEE9FA',
          warm: '#FDF1E5',
          navy: '#1B1F4E',
          body: '#3F3F4D',
          teal: '#2F7566',
          gold: '#FDD55C',
          card: '#FCF1E3',
          plum: '#222560',
          frame: '#0D1946',
        },
        dusk: {
          DEFAULT: '#1D2070',
          deep: '#15185A',
        },
        lilac: {
          DEFAULT: '#B79CF2',
          soft: '#EEE5FF',
        },
        mint: {
          DEFAULT: '#5CC98B',
          soft: '#DFF5E6',
        },
        star: {
          DEFAULT: '#FFD166',
          deep: '#FFC145',
          soft: '#FFF3D6',
        },
      },
      fontFamily: {
        rounded: ['var(--font-fredoka)', 'Fredoka', 'Nunito', 'system-ui', 'sans-serif'],
        display: ['var(--font-fredoka)', 'Fredoka', 'Nunito', 'system-ui', 'sans-serif'],
        sans: ['var(--font-nunito)', 'Nunito', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #1E3A8A 0%, #3B82F6 55%, #4ECDC4 100%)',
        'gradient-hero': 'linear-gradient(180deg, #171A3D 0%, #1E3A8A 60%, #2E5FBF 100%)',
        'gradient-night': 'linear-gradient(180deg, #171A3D 0%, #1E1B4B 55%, #1E3A8A 100%)',
        'gradient-sun': 'linear-gradient(135deg, #FFD166 0%, #FFB84D 100%)',
      },
      borderRadius: {
        'xl': '1rem',
        '2xl': '1.25rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
      boxShadow: {
        'soft': '0 10px 30px rgba(30, 27, 75, 0.08)',
        'card': '0 18px 44px rgba(30, 27, 75, 0.12)',
        'lift': '0 22px 50px rgba(30, 27, 75, 0.16)',
        'glow': '0 8px 28px rgba(255, 193, 69, 0.4)',
        'glow-blue': '0 0 40px rgba(59, 130, 246, 0.3)',
      },
      animation: {
        'twinkle': 'twinkle 3.5s ease-in-out infinite',
        'float': 'float 5s ease-in-out infinite',
        'breathe': 'breathe 7s ease-in-out infinite',
        'bob': 'bob 4.5s ease-in-out infinite',
        'wiggle': 'wiggle 0.55s ease-in-out',
        'fade-in': 'fadeIn 0.2s ease-out forwards',
        'sway': 'sway 5.6s ease-in-out infinite',
        'glow': 'glow 3.8s ease-in-out infinite',
        'firefly': 'firefly 9s ease-in-out infinite',
        'flicker': 'flicker 4.2s ease-in-out infinite',
        'shimmer': 'shimmer 5s ease-in-out infinite',
      },
      keyframes: {
        twinkle: {
          '0%, 100%': { opacity: '0.25', transform: 'scale(0.9)' },
          '50%': { opacity: '0.9', transform: 'scale(1.1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0) rotate(var(--float-rotate, 0deg))' },
          '50%': { transform: 'translateY(-12px) rotate(var(--float-rotate, 0deg))' },
        },
        breathe: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.014)' },
        },
        bob: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-9px)' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(0deg) scale(1)' },
          '25%': { transform: 'rotate(-9deg) scale(1.08)' },
          '75%': { transform: 'rotate(9deg) scale(1.08)' },
        },
        sway: {
          '0%, 100%': { transform: 'rotate(-2.4deg)' },
          '50%': { transform: 'rotate(2.4deg)' },
        },
        glow: {
          '0%, 100%': { opacity: '0.5', transform: 'scale(0.94)' },
          '50%': { opacity: '1', transform: 'scale(1.08)' },
        },
        firefly: {
          '0%': { opacity: '0', transform: 'translate(0, 0)' },
          '12%': { opacity: '1' },
          '45%': { opacity: '0.3', transform: 'translate(calc(var(--fx) * 0.6), calc(var(--fy) * 0.45))' },
          '60%': { opacity: '1' },
          '88%': { opacity: '0.9' },
          '100%': { opacity: '0', transform: 'translate(var(--fx), var(--fy))' },
        },
        flicker: {
          '0%, 100%': { opacity: '0.75' },
          '18%': { opacity: '1' },
          '30%': { opacity: '0.82' },
          '46%': { opacity: '0.98' },
          '63%': { opacity: '0.7' },
          '80%': { opacity: '0.95' },
        },
        shimmer: {
          '0%, 100%': { opacity: '0.15', transform: 'scale(0.6) rotate(0deg)' },
          '50%': { opacity: '1', transform: 'scale(1) rotate(20deg)' },
        },
        fadeIn: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
