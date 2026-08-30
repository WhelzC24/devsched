import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // `new-design` is the redesign working copy, gitignored and kept only until the merge is
  // signed off. ESLint's flat config does not read `.gitignore`, so without this it lints the
  // duplicate tree and reports errors for files that are not part of the build.
  globalIgnores(['dist', 'new-design']),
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
      // These were downgraded during the jsx-a11y rollout when there were 72 violations.
      // That backlog is now cleared — `eslint .` reports zero warnings — so these could be
      // promoted to 'error' to stop the backlog reforming. Left as 'warn' deliberately:
      // flipping them is a separate decision from the boundary rule below, and promoting a
      // rule should be its own change so the commit that breaks a build is the honest one.
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/no-static-element-interactions': 'warn',
      'jsx-a11y/label-has-associated-control': 'warn',
      'jsx-a11y/no-autofocus': 'warn',
    },
  },
  {
    // ── Data-access boundary ──────────────────────────────────────────────────────
    // Presentation files may not talk to Supabase directly. Queries belong in
    // `src/hooks/use*.ts` (stateful access) or `src/lib/*.ts` (operations), and derived
    // shapes belong in plain `.ts` modules like `src/pages/dashboardGroupProjects.ts`.
    //
    // The point is redesign safety. A page that owns both its markup and its queries
    // cannot be restyled without editing its data layer in the same breath — today
    // `CourseWorkspace.tsx` holds 22 Supabase calls beside 162 `className` attributes.
    // Keeping the two apart means a visual change can only touch presentation.
    //
    // `.ts` files are unrestricted; this is a rule about mixing concerns, not about
    // Supabase being dangerous.
    files: ['src/pages/**/*.tsx', 'src/components/**/*.tsx'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/lib/supabase', '@/lib/supabase'],
          message:
            'Do not query Supabase from a .tsx file. Put the call in a hook (src/hooks/use*.ts) '
            + 'or a lib module (src/lib/*.ts) and consume the result here, so this file can be '
            + 'restyled without touching data access. See lib/avatars.ts or hooks/useTasks.ts.',
        }],
      }],
    },
  },
  {
    // Grandfathered: these 25 files predate the boundary above and are exempt so the rule
    // can land as an error rather than warning noise, which the codebase has learned to
    // ignore. This list is a to-do, and it may only ever shrink — delete an entry when you
    // lift that file's queries out, and never add one. New files get no exemption.
    files: [
      'src/components/AcademicCalendar.tsx',
      'src/components/Layout.tsx',
      'src/pages/AdminDashboard.tsx',
      'src/pages/Auth.tsx',
      'src/pages/CourseWorkspace.tsx',
      'src/pages/Courses.tsx',
      'src/pages/Dashboard.tsx',
      'src/pages/ForgotPassword.tsx',
      'src/pages/InstructorDashboard.tsx',
      'src/pages/Profile.tsx',
      'src/pages/Progress.tsx',
      'src/pages/ProjectWorkspace.tsx',
      'src/pages/Projects.tsx',
      'src/pages/Resources.tsx',
      'src/pages/admin/AuditLogsTab.tsx',
      'src/pages/admin/CoursesOversightTab.tsx',
      'src/pages/admin/OverviewTab.tsx',
      'src/pages/admin/ProjectsOversightTab.tsx',
      'src/pages/admin/UsersTab.tsx',
      'src/pages/instructor/DashboardTab.tsx',
      'src/pages/instructor/GroupProjectsOverview.tsx',
      'src/pages/instructor/ScheduleTab.tsx',
      'src/pages/instructor/StudentTableOverview.tsx',
      'src/pages/instructor/StudentsTab.tsx',
      'src/pages/instructor/WorkloadHeatmap.tsx',
    ],
    rules: {
      'no-restricted-imports': 'off',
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
