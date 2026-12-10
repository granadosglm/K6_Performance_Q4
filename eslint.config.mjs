// QuickPizza-Performance — eslint.config.mjs
// Los scripts corren en k6 (goja), no en Node: por eso `no-undef` está activo y solo se declaran
// los globals que k6 sí provee. Un `process`, `require` o `Buffer` por error se detecta aquí.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';

const k6Globals = {
  __ENV: 'readonly',
  __VU: 'readonly',
  __ITER: 'readonly',
  open: 'readonly',
  console: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  TextEncoder: 'readonly',
  TextDecoder: 'readonly',
};

const sourceDirs = ['scenarios/**/*.js', 'shared/**/*.js', 'workloads/**/*.js', 'tests/**/*.js'];

const endpointMessage =
  'Los paths del SUT se declaran solo en shared/endpoints.js. Usa ENDPOINTS en lugar de escribir el path.';

export default [
  { ignores: ['node_modules/**', 'results/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      globals: k6Globals,
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
      'no-var': 'error',
    },
  },
  {
    // Convención del repo: ningún path escrito a mano fuera de shared/endpoints.js.
    files: sourceDirs,
    ignores: ['shared/endpoints.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Literal[value=/\\/api\\//]', message: endpointMessage },
        { selector: 'TemplateElement[value.raw=/\\/api\\//]', message: endpointMessage },
      ],
    },
  },
  {
    // Convención del repo: shared/ es la capa base y no importa de capas superiores.
    files: ['shared/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/services/**', '**/scenarios/**', '**/workloads/**', '**/tests/**'],
              message: 'shared/ es la capa base: no importa de services/, scenarios/, workloads/ ni tests/.',
            },
          ],
        },
      ],
    },
  },
  {
    // Convención del repo: los scenarios deciden el flujo, no llaman a la API ni conocen los paths.
    // Cada endpoint tiene su función en services/quickpizza-service.js.
    files: ['scenarios/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'k6/http',
              message: 'Los scenarios no llaman a la API directamente: usa una función de services/.',
            },
          ],
          patterns: [
            {
              group: ['**/shared/endpoints.js'],
              message: 'Los paths viven en services/: el scenario no los importa.',
            },
          ],
        },
      ],
    },
  },
  prettier,
];
