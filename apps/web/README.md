# Web App

React/Vite frontend for foundation auth, shell, datasource settings, and report navigation.

## Local commands

```bash
cd apps/web
npm install
npm run dev
npm run build
npm test
```

The Vite dev server proxies `/api` to `http://localhost:8000`.

## Scope

- Login and Email OTP screens.
- App shell with tenant/user menu.
- Internal admin tenant-context awareness.
- Datasource settings and report navigation placeholders with empty states.

HCW dashboard/report UI work must use `.agents/skills/hcw-finance-frontend/SKILL.md`.
