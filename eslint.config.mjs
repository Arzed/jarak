import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [
      ".agents/**",
      ".local/**",
      "playwright-report/**",
      "test-results/**",
      "drizzle/**",
    ],
  },
];

export default eslintConfig;
