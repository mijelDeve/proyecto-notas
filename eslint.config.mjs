import boundaries from 'eslint-plugin-boundaries';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

/**
 * Reglas de arquitectura (NOTAS.md §5). Incumplirlas hace fallar `pnpm lint`.
 *   1. Las dependencias apuntan hacia adentro: infraestructura e interfaz → aplicacion → dominio.
 *   2. `dominio` es TypeScript puro, sin librerías externas.
 *   3. Un módulo solo importa de otro a través de su `index.ts`.
 */

const mismoModulo = { modulo: '{{ from.captured.modulo }}' };
const delModulo = (type) => ({ to: { element: { type, captured: mismoModulo } } });
const compartido = (...capas) =>
  capas.map((capa) => ({ to: { element: { type: `compartido-${capa}` } } }));
const hacia = (...types) => ({ to: { element: { types } } });
/** Regla 3: de otro módulo solo se importa su API pública, el index.ts. */
const otrosModulos = { to: { element: { type: 'modulo', fileInternalPath: 'index.ts' } } };

const reglaDeArquitectura = {
  default: 'disallow',
  message:
    'Arquitectura: «{{ from.type }}» no puede importar «{{ to.type }}». Entre módulos, solo su index.ts (@/modulos/<modulo>). Ver NOTAS.md §5.',
  policies: [
    {
      from: { element: { type: 'dominio' } },
      allow: [delModulo('dominio'), ...compartido('dominio')],
    },
    {
      from: { element: { type: 'aplicacion' } },
      allow: [delModulo('dominio'), delModulo('aplicacion'), ...compartido('dominio')],
    },
    {
      from: { element: { type: 'infraestructura' } },
      allow: [
        delModulo('dominio'),
        delModulo('aplicacion'),
        delModulo('infraestructura'),
        otrosModulos,
        ...compartido('dominio', 'infraestructura'),
      ],
    },
    {
      from: { element: { type: 'interfaz' } },
      allow: [
        delModulo('dominio'),
        delModulo('aplicacion'),
        delModulo('interfaz'),
        otrosModulos,
        hacia('composicion'),
        ...compartido('dominio', 'interfaz'),
      ],
    },
    {
      // index.ts: expone lo que otros módulos y las rutas pueden usar
      from: { element: { type: 'modulo' } },
      allow: [
        delModulo('dominio'),
        delModulo('aplicacion'),
        delModulo('infraestructura'),
        delModulo('interfaz'),
      ],
    },
    { from: { element: { type: 'compartido-dominio' } }, allow: compartido('dominio') },
    {
      from: { element: { type: 'compartido-infraestructura' } },
      allow: compartido('dominio', 'infraestructura'),
    },
    {
      from: { element: { type: 'compartido-interfaz' } },
      allow: compartido('dominio', 'interfaz'),
    },
    {
      // Conecta puertos con adaptadores: el único sitio que ve la infraestructura de todos los módulos
      from: { element: { type: 'composicion' } },
      allow: [
        hacia('aplicacion', 'infraestructura', 'dominio', 'modulo', 'composicion'),
        ...compartido('dominio', 'infraestructura'),
      ],
    },
    {
      // Rutas de Next.js: delgadas. Usan la API pública de los módulos y la composición.
      from: { element: { type: 'app' } },
      allow: [otrosModulos, hacia('composicion', 'app'), ...compartido('dominio', 'interfaz')],
    },
    {
      // instrumentation.ts: el arranque del servidor solo pide tareas a la composición
      from: { element: { type: 'arranque' } },
      allow: [hacia('composicion')],
    },
  ],
};

const config = [
  {
    ignores: [
      '.next/**',
      'dist/**',
      'node_modules/**',
      'drizzle/**',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.ts', 'src/**/pruebas.ts', 'src/**/pruebas/**'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { alwaysTryTypes: true } },
      'boundaries/legacy-templates': false,
      'boundaries/elements': [
        { type: 'dominio', pattern: 'src/modulos/*/dominio', capture: ['modulo'], exclusive: true },
        {
          type: 'aplicacion',
          pattern: 'src/modulos/*/aplicacion',
          capture: ['modulo'],
          exclusive: true,
        },
        {
          type: 'infraestructura',
          pattern: 'src/modulos/*/infraestructura',
          capture: ['modulo'],
          exclusive: true,
        },
        {
          type: 'interfaz',
          pattern: 'src/modulos/*/interfaz',
          capture: ['modulo'],
          exclusive: true,
        },
        // Lo que queda de la carpeta del módulo: su index.ts
        { type: 'modulo', pattern: 'src/modulos/*', capture: ['modulo'] },
        { type: 'compartido-dominio', pattern: 'src/compartido/dominio' },
        { type: 'compartido-infraestructura', pattern: 'src/compartido/infraestructura' },
        { type: 'compartido-interfaz', pattern: 'src/compartido/interfaz' },
        { type: 'composicion', pattern: 'src/composicion' },
        { type: 'app', pattern: 'src/app' },
        { type: 'arranque', pattern: 'src/instrumentation.ts', mode: 'file' },
      ],
    },
    rules: {
      'boundaries/dependencies': ['error', reglaDeArquitectura],
      // Todo archivo de src/ debe pertenecer a una capa conocida
      'boundaries/no-unknown-files': 'error',
    },
  },
  {
    // Regla 2: el dominio es TypeScript puro
    files: ['src/modulos/*/dominio/**/*.ts', 'src/compartido/dominio/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\.{1,2}/|@/)',
              message: 'El dominio es TypeScript puro: sin librerías externas ni módulos de Node.',
            },
          ],
        },
      ],
    },
  },
  {
    // La aplicación tampoco conoce el framework ni la persistencia
    files: ['src/modulos/*/aplicacion/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(next|react|react-dom|drizzle-orm|pg|zod|server-only|@tiptap|idb)(/.*)?$',
              message:
                'La aplicación no conoce Next.js, React, Tiptap, Drizzle, pg ni Zod: usa puertos.',
            },
          ],
        },
      ],
    },
  },
];

export default config;
