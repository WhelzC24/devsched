# Verification and deployment

- Use `npm test` for the Vitest suite, `npm run test:db` for project movement and authority database checks, and `npm run gate` for the complete TypeScript, lint, test, build, design, PWA, and contrast gate.
- After configuration, skill, installer, or repository-layout changes, run `bash scripts/validate.sh`. For a non-trivial completed change, run `codex review --uncommitted` after the local gate and address actionable findings.
- Check mobile-mcp/ADB connectivity before device verification. Use the connected physical phone when available; only when no device is connected, use an Android emulator in Docker. Verify emulator prerequisites and report unavailable coverage rather than claiming installed-PWA parity or changing host virtualization implicitly.
- Use Playwright MCP with its headed Helium profile for role-based visual verification. The local contrast audit continues to use its project-local Chrome DevTools adapter. Use Supabase MCP for live Supabase database changes; never place secrets in source or memories.
- `.github/workflows/deploy.yml` deploys on pushes to `master`: it builds with Node 24 and synchronizes `dist/` to the configured Hostinger FTP root. The deploy workflow builds and uploads; it does not replace local validation.
- Production requires SPA deep-link fallback and an uncached service worker. After deployment, check the GitHub Actions run and a fresh private-window direct route.
- Read `mem:project/overview` for the project entry point and `mem:task_completion` for the final command sequence.