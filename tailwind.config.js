/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
    './index.html',
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: "hsl(var(--sidebar))",
        toolbar: "hsl(var(--toolbar))",
        inspector: "hsl(var(--inspector))",
        "nav-active": "hsl(var(--nav-active))",
        "sel-row": "hsl(var(--sel-row))",
        tint: {
          DEFAULT: "hsl(var(--tint))",
          foreground: "hsl(var(--tint-foreground))",
          line: "hsl(var(--tint-line))",
        },
        rule: "hsl(var(--rule))",
        faint: "hsl(var(--faint))",
        "key-col": "hsl(var(--key-col))",
        "key-cell": "hsl(var(--key-cell))",
        "key-strong": "hsl(var(--key-strong))",
        pos: "hsl(var(--pos))",
        warn: {
          DEFAULT: "hsl(var(--warn))",
          bg: "hsl(var(--warn-bg))",
          line: "hsl(var(--warn-line))",
        },
        "neg-bg": "hsl(var(--neg-bg))",
        control: {
          DEFAULT: "hsl(var(--control))",
          press: "hsl(var(--control-press))",
        },
        scrim: "hsl(var(--scrim))",
      },
      fontSize: {
        "2xs": ["11px", "1.3"],
        xs: ["12px", "1.35"],
        sm: ["13px", "1.38"],
        base: ["15px", "1.4"],
        lg: ["20px", "1.25"],
        xl: ["28px", "1.15"],
      },
      boxShadow: {
        control: "var(--shadow-control)",
        float: "var(--shadow-float)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        ctl: "6px",
        item: "4px",
        sheet: "12px",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
