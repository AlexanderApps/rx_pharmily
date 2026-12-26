const { light } = require("./src/shared/theme/colors.json");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    // Replaces Tailwind's own colours, so bg-blue-500 and the like don't exist and
    // every colour comes from colors.json.
    colors: {
      transparent: "transparent",
      ...Object.fromEntries(Object.keys(light).map((name) => [name, `rgb(var(--${name}) / <alpha-value>)`])),
    },
    extend: {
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
