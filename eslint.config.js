// ESLint flat config: the recommended rule sets, with formatting left to Prettier.
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/", "apps/server/src/generated/", "**/node_modules/"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["apps/server/**", "packages/**", "scripts/**", "*.{js,ts}"],
    languageOptions: { globals: { ...globals.node, Bun: "readonly" } },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // Tests read untyped JSON responses; `any` keeps them short.
    files: ["apps/server/test/**"],
    rules: { "@typescript-eslint/no-explicit-any": "off" },
  },
  prettier,
);
