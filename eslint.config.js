import js from "@eslint/js";
import globals from "globals";
import jsdoc from "eslint-plugin-jsdoc";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "frontend", "BACKUP", "demo", "server/tests/fixtures"] },
  {
    files: ["server/**/*.{ts,mjs}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2023, globals: globals.node },
    rules: { "no-control-regex": "off" },
  },
  {
    files: ["server/**/*.ts"],
    ignores: ["server/tests/**"],
    extends: [jsdoc.configs["flat/recommended-tsdoc-error"]],
    rules: {
      "jsdoc/require-jsdoc": [
        "error",
        {
          require: {
            FunctionDeclaration: true,
            ClassDeclaration: true,
            MethodDefinition: false,
            ArrowFunctionExpression: false,
            FunctionExpression: false,
          },
          publicOnly: true,
        },
      ],
      "jsdoc/require-param": "off",
      "jsdoc/require-returns": "off",
      "jsdoc/tag-lines": ["error", "any", { startLines: 1 }],
      "jsdoc/check-param-names": ["error", { disableMissingParamChecks: true }],
    },
  },
);
