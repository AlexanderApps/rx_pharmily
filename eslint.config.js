const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

const importRules = [
  {
    name: "react-native",
    importNames: ["Alert"],
    message: "Use @/shared/utils/alert. This one does nothing in a browser.",
  },
  {
    name: "react-native",
    importNames: ["useColorScheme", "useWindowDimensions"],
    message: "Use useTheme() for colours and useLayout() for sizes.",
  },
];

module.exports = defineConfig([
  expo,
  { ignores: ["dist*", "android", "ios", "supabase", ".expo", "**/*.d.ts"] },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "no-restricted-imports": ["error", { paths: importRules }],
    },
  },
  {
    // Screens and features use the named colours, never a colour code of their own.
    files: ["src/app/**/*.tsx", "src/features/**/*.tsx", "src/shared/ui/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/#[0-9a-fA-F]{3,8}\\b/], TemplateElement[value.raw=/#[0-9a-fA-F]{6}\\b/]",
          message: "Use a named colour from shared/theme/colors.json.",
        },
      ],
    },
  },
  {
    files: [
      "src/shared/theme/**",
      "src/shared/utils/alert.ts",
    ],
    rules: { "no-restricted-imports": "off" },
  },
]);
