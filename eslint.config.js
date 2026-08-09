import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // 72 pre-existing violations as of the jsx-a11y rollout; warn for now, fix incrementally.
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/no-static-element-interactions': 'warn',
      'jsx-a11y/label-has-associated-control': 'warn',
      'jsx-a11y/no-autofocus': 'warn',
    },
  },
  {
    // Untitled UI vendored component kit (src/components/{base,application,foundations,shared-assets})
    // intentionally co-locates components with constants/types/HOCs per file — a deliberate
    // library pattern from the upstream generator, not a bug in this codebase.
    files: [
      'src/components/base/**/*.{ts,tsx}',
      'src/components/application/**/*.{ts,tsx}',
      'src/components/foundations/**/*.{ts,tsx}',
      'src/components/shared-assets/**/*.{ts,tsx}',
    ],
    rules: {
      'react-refresh/only-export-components': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      // Generic polymorphic wrappers (e.g. `<h1 {...props} />`) always render with
      // consumer-supplied children; the rule can't see that statically.
      'jsx-a11y/heading-has-content': 'off',
    },
  },
])
