# Digital Museum API

NestJS modular-monolith backend for the Digital Museum MVP. The schema and endpoint naming follow `../docs/DATA_MODEL.md` and the uploaded `Digital_Museum_SRS_MVP.md` (sections 9–13).

## Stack

- NestJS 10 + TypeScript
- PostgreSQL 15/16
- TypeORM 0.3 with explicit SQL migration; `synchronize: false`
- JWT access and refresh tokens stored only in HttpOnly cookies; refresh token rotation
- bcrypt password hashing, DTO validation, Helmet, CORS credentials, request throttling

## Local setup

From the project root:

```bash
cp backend/.env.example backend/.env
# Edit DATABASE_URL and replace both JWT secrets with long random values.
docker compose up -d postgres
cd backend
npm install
npm run migration:run
npm run seed:demo
npm run start:dev
```

API base URL: `http://localhost:4000/api/v1`  
Health: `GET http://localhost:4000/api/v1/health`

Windows PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
 docker compose up -d postgres
 cd backend
 npm.cmd install
 npm.cmd run migration:run
 npm.cmd run seed:demo
 npm.cmd run start:dev
```

The seed command inserts four museum directory records based on official institution information. The sample artifact, collection, exhibition and tour records are fictional and seeded as `archived` so they do not appear in the public API. All seeded users share the local-only password `DemoPass123!`:

| Account | Role |
|---|---|
| `visitor@example.test` | Registered visitor |
| `editor@seaheritage.test` | Editor in museum 1 |
| `reviewer@seaheritage.test` | Reviewer in museum 1 |
| `admin@coastal.test` | Platform admin and museum 2 admin |

Do not use these credentials outside a local demo. The records use stable UUIDs that match the frontend demo dataset where practical.

## Database and integrity

The initial migration creates the SRS entities:

- `users`, `museums`, `museum_memberships`
- `collections`, `artifacts`, `collection_artifacts`
- `exhibitions`, `exhibition_artifacts`
- `media_assets`, `artifact_media`
- `virtual_tours`, `tour_scenes`, `tour_hotspots`
- `narrations`, `content_sources`, `favorites`, `audit_logs`

`auth_sessions` is an implementation table for refresh-token rotation. `users.platform_role` supports the SRS Platform Admin actor.

Museum isolation is enforced in the service and by PostgreSQL triggers for collection/artifact, exhibition/artifact, artifact/media, hotspot scene/artifact targets, narration parents, tour-scene media and owned cover media. The join tables retain the SRS composite primary keys; same-museum ownership is verified by triggers because the SRS join rows do not carry `museum_id`.

## API endpoints implemented

All routes are prefixed by `/api/v1`. Public routes return only published content from active museums. Admin routes require the HttpOnly `dm_access` cookie and active museum membership. The rotating `dm_refresh` cookie is also HttpOnly. Login/refresh never return either token in JSON; the frontend sends cookies automatically and refreshes the access cookie after a 401.

| Method | Endpoint | Access |
|---|---|---|
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public; sets refresh cookie |
| POST | `/auth/refresh` | Refresh cookie; rotates session |
| POST | `/auth/logout` | Authenticated |
| GET | `/auth/me` | Authenticated |
| PATCH | `/users/me` | Authenticated |
| GET | `/health` | Public |
| GET | `/museums` | Public |
| GET | `/users/me/museums` | Authenticated; returns active museum memberships for the current user |
| GET | `/museums/:museumId/manage/artifacts` | Editor/Admin; all artifact statuses for the selected museum |
| GET | `/museums/:slug` | Public |
| POST/PATCH | `/admin/museums[/:id]` | Platform Admin |
| POST | `/admin/museums/:id/activate` or `/suspend` | Platform Admin |
| GET | `/admin/audit-logs` | Platform Admin |
| GET | `/museums/:museumId/audit-logs` | Museum Admin |
| GET/POST | `/museums/:museumId/members` | Museum Admin |
| PATCH/DELETE | `/museums/:museumId/members/:membershipId` | Museum Admin |
| GET | `/artifacts`, `/artifacts/:id`, `/artifacts/slug/:slug` | Public |
| GET | `/museums/:museumId/artifacts` | Public |
| POST/PATCH/DELETE | `/museums/:museumId/artifacts[/.../:id]` | Editor/Admin |
| POST | `/museums/:museumId/artifacts/:id/media` and `/sources` | Editor/Admin; same-museum validation |
| POST | `/museums/:museumId/artifacts/:id/submit` | Editor/Admin |
| POST | `/museums/:museumId/artifacts/:id/approve` | Reviewer/Admin |
| POST | `/museums/:museumId/artifacts/:id/request-changes` | Reviewer/Admin |
| POST | `/museums/:museumId/artifacts/:id/publish` | Museum Admin |
| GET | `/collections/:id`, `/collections/slug/:slug` | Public |
| POST/PATCH | `/museums/:museumId/collections` and `/:id` | Editor/Admin |
| PUT | `/museums/:museumId/collections/:id/artifacts` | Editor/Admin; transactional replacement |
| POST | `/museums/:museumId/collections/:id/submit|publish` | Editor/Admin / Museum Admin |
| GET | `/exhibitions`, `/exhibitions/:id`, `/exhibitions/slug/:slug` | Public |
| POST/PATCH | `/museums/:museumId/exhibitions` and `/:id` | Editor/Admin |
| PUT | `/museums/:museumId/exhibitions/:id/artifacts` | Editor/Admin; transactional replacement |
| POST | `/museums/:museumId/exhibitions/:id/submit|publish` | Editor/Admin / Museum Admin |
| POST/GET | `/museums/:museumId/media/upload-url`, `/museums/:museumId/media` | Editor/Admin |
| GET | `/media/:id` | Public only when media is ready and linked to public content |
| GET | `/tours`, `/tours/:id`, `/tours/slug/:slug` and `/museums/:museumId/tours` | Public |
| POST | `/museums/:museumId/tours` | Editor/Admin |
| POST | `/museums/:museumId/tours/:tourId/scenes` | Editor/Admin |
| POST | `/museums/:museumId/tours/:tourId/scenes/:sceneId/hotspots` | Editor/Admin |
| POST | `/museums/:museumId/tours/:tourId/submit` | Editor/Admin |
| POST | `/museums/:museumId/tours/:tourId/publish` | Museum Admin; requires pending tour |
| GET/POST | `/artifacts/:artifactId/narrations`, `/museums/:museumId/narrations` | Public / Editor/Admin |
| GET/PATCH/DELETE | `/museums/:museumId/narrations?artifactId=...`, `/museums/:museumId/narrations/:id` | Editor/Admin |
| POST/DELETE | `/museums/:museumId/narrations/:id/audio` | Editor/Admin |
| POST | `/museums/:museumId/narrations/:id/generate-audio` | Editor/Admin |
| GET/POST/DELETE | `/users/me/favorites[/:artifactId]` | Authenticated |
| GET | `/search?q=...` | Public |

## Frontend connection

The Next.js project includes `lib/backend-api.ts` and `.env.local.example`. The `/admin` screen signs in, loads the current user's museum memberships and provides database-backed artifact CRUD. Set:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1
```

The adapter supports museum, artifact, collection, exhibition, tour and search calls. Existing pages intentionally remain on the in-memory mock repositories until their synchronous data access is migrated to async server components. Slug endpoints are included so routes such as `/artifacts/[slug]` can resolve records without exposing internal IDs.

## Deliberate MVP boundaries

- **Object storage:** media metadata and validation are implemented, and the API reserves a server-generated storage key. A real signed upload URL, upload completion verification and S3-compatible provider adapter are not implemented. The upload-url response explicitly returns `uploadUrl: null` rather than pretending an upload is ready.
- **TTS:** narration records, transcript, text/config hash and queued request state are implemented. A provider adapter/worker, real audio generation, job polling and retry worker are not implemented. The API response explains this boundary.
- **Tour editor:** tour/scene/hotspot creation, scope validation and publish preconditions are implemented. Scene/hotspot patch/delete routes and a panorama renderer are not yet implemented.
- **Artifact CRUD mode:** the admin UI uses direct publishing as requested: create writes `published`, update saves immediately without auto-moving to `pending`, and delete archives the record. The backend workflow endpoints remain available for later editorial use, but are not part of the current artifact CRUD screen. Collection/exhibition workflow remains separate.
- **Search:** basic PostgreSQL ILIKE search covers published artifacts, collections and exhibitions. Advanced ranking, category facets and a dedicated full-text index remain future work.
- **Audit:** key artifact, membership, collection/exhibition relation, tour, narration and media actions are logged. Some low-impact update routes can still be expanded with before/after snapshots.
- **Auth:** refresh tokens are rotated and hashed in `auth_sessions`; email verification, password reset and account invitation delivery are not implemented.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

Run migration and seed against a local PostgreSQL instance before API smoke testing. `synchronize` is disabled in every environment; schema changes must be introduced through migrations.

## Media and audio guide (local development)

Upload a real file with `POST /api/v1/museums/:museumId/media/upload` using multipart fields `file` and `mediaType`. Supported `mediaType`: `image`, `video`, `audio`, `panorama`, `model3d`, `document`. Local files are stored under `MEDIA_STORAGE_DIR` (default `uploads`) and served only after being linked to published content.

Link an artifact image/model with `POST /api/v1/museums/:museumId/artifacts/:artifactId/media` and `{\"mediaAssetId\":\"...\",\"role\":\"gallery\"}` (or `model3d`). For narration, create the transcript with `POST /api/v1/museums/:museumId/narrations` (audio is optional), upload an audio file with `mediaType=audio`, then attach it with `POST /api/v1/museums/:museumId/narrations/:narrationId/audio` and `{\"audioMediaId\":\"...\"}`. A narration can also be edited with `PATCH /api/v1/museums/:museumId/narrations/:narrationId`; changing the transcript detaches the previous audio so stale audio is not served.

TTS audio is generated through `POST /api/v1/museums/:museumId/narrations/:id/generate-audio` when `TTS_PROVIDER=google-cloud` and `GOOGLE_CLOUD_TTS_API_KEY` are configured. Without a key the narration ends as `failed` but its transcript remains public, and the public artifact page can read it aloud with the browser SpeechSynthesis fallback. For production, replace local storage with S3-compatible private storage, signed upload URLs, CDN, malware scanning and backup lifecycle.

## Import hồ sơ mẫu: Trống đồng Đông Sơn

Sau khi đã chạy migration và seed cơ sở dữ liệu nền, chạy:

```bash
npm run seed:dong-son
```

Script `src/database/seed-dong-son-drum.ts` là idempotent theo slug và nguồn URL. Script tạo/cập nhật:

- Hồ sơ công khai `trong-dong-dong-son` tại Bảo tàng Lịch sử Quốc gia.
- Nguồn tham khảo bài viết Bảo tàng Lịch sử Quốc gia ngày 30/07/2014.
- Bộ sưu tập `trong-dong-va-van-hoa-dong-son`.
- Triển lãm `trong-dong-dong-son-van-minh-thoi-dung-nuoc`.
- Transcript tiếng Việt ở trạng thái ready, chưa có audio.

Không tự tạo accession number, kích thước, ảnh, panorama, mô hình 3D hay provenance cá thể. Niên đại TK V TCN – TK I–III SCN được ghi rõ là niên đại khái quát của loại I Heger theo bài viết, không phải niên đại xác định của một cá thể.
