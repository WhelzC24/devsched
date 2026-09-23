# Suggested commands

- Install dependencies: `npm install`. Local development: `npm run dev`; production build: `npm run build`; preview: `npm run preview`.
- Fast checks: `npm run lint`, `npm test`, and `npm run test:db`. Full app gate: `npm run gate`.
- Repository configuration validation on Windows: `bash scripts/validate.sh`.
- Serena health check on this Windows console: `$env:PYTHONIOENCODING = 'utf-8'; serena project health-check .`. Refresh the semantic index with the same environment variable and `serena project index .`.
- Use PowerShell-native commands for local inspection and `rg` for text search. Read `mem:task_completion` for the required final checks.