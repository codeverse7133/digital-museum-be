# PostgreSQL tour E2E fixtures

The E2E suite intentionally skips unless a dedicated disposable test DB and fixture identities are configured. Never point `DATABASE_URL_TEST` at production or a developer database containing valuable data.

1. Create a fresh PostgreSQL database and apply migrations: `DATABASE_URL_TEST=postgres://... npm run migration:run` (PowerShell: `$env:DATABASE_URL=$env:DATABASE_URL_TEST; npm run migration:run`).
2. Seed two active museums, one active `editor` membership for Museum A, and a second museum B with a tour, scene, and hotspot. The Museum A editor must have no membership in Museum B.
3. Configure `DATABASE_URL_TEST`, `E2E_MUSEUM_A_ID`, `E2E_MUSEUM_B_ID`, `E2E_EDITOR_A_EMAIL`, `E2E_EDITOR_A_PASSWORD`, `E2E_MUSEUM_B_TOUR_ID`, `E2E_MUSEUM_B_SCENE_ID`, and `E2E_MUSEUM_B_HOTSPOT_ID`.
4. Run `npm run test:e2e -- --runInBand` from `backend`.

The first test creates a new tour in Museum A and verifies multiple scene creation, unique start-scene switching, hotspot create/update/delete. The isolation test verifies cross-museum read/update/delete requests return 404. Missing fixture variables cause these E2E cases to skip, not pass against fabricated data.
