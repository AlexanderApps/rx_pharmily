const { light } = require("./src/shared/theme/colors.json");

/** @type {import('tailwindcss').Config} */
module.exports = {
  // On a touch screen a hover colour would stick after a tap.
  future: { hoverOnlyWhenSupported: true },
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    // Replaces Tailwind's own colours, so bg-blue-500 and the like don't exist and
    // every colour comes from colors.json.
    colors: {
      transparent: "transparent",
      black: "rgb(0 0 0 / <alpha-value>)",
      ...Object.fromEntries(Object.keys(light).map((name) => [name, `rgb(var(--${name}) / <alpha-value>)`])),
    },
    extend: {
      boxShadow: { pop: "0 8px 24px rgba(16, 21, 29, 0.18)" },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
      fontSize: {
        "phone-title": ["24px", "30px"],
        title: ["20px", "28px"],
        section: ["16px", "24px"],
        body: ["15px", "21px"],
        "body-pc": ["14px", "20px"],
        label: ["13px", "18px"],
        small: ["12px", "16px"],
      },
    },
  },
  corePlugins: {
    preflight: false,
  },
  plugins: [],
};
