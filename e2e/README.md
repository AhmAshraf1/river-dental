# River Dental Training E2E smoke tests

Read-only Playwright smoke tests. They load public pages, check the country
picker dial codes, check for sideways scroll on form pages, and (optionally)
open the admin Provider Applications list. They never submit a form or click
approve, decline or create buttons.

## Run locally

```bash
cd e2e
npm install
npx playwright install chromium
npm test                       # against the live site
BASE_URL=http://localhost:5173 npm test   # against a local frontend
npm run test:list              # list tests without running them
```

Admin test (skipped unless both variables are set):

```bash
E2E_ADMIN_EMAIL=... E2E_ADMIN_PASSWORD=... npm test -- tests/admin.spec.ts
```

Never put the admin credentials in a file in the repo. Export them in your shell.

## CI

`.github/workflows/e2e.yml` runs daily and on manual dispatch (input `base_url`).
Set these repository secrets for the admin test:

- `E2E_ADMIN_EMAIL`
- `E2E_ADMIN_PASSWORD`

On failure, the workflow uploads `playwright-report/` and `test-results/` (traces, screenshots).
