# Architecture & Standards

## 1. Core Principles
- **Safety First:** Default to parent-approved interactions for Kid accounts, with an optional "Adult Mode" toggle (`AppConfig.adult_mode_enabled` / `User.require_approval`) for mature users.
- **Financial Transparency:** Real-time "Base Cost" and print-zone multiplier data ("The Business Eye") are visible to both Kids and Parents to encourage business literacy.
- **Kid-Friendly UX:** The Creator UI must be intuitive, visual, and educational.
- **Modular Design:** Keep AI engines (`services/ai-worker`), FastAPI orchestration (`services/api`), database schemas (`packages/db`), and frontends (`apps/droplab-creator`, `apps/droplab-parent`) cleanly separated.

## 2. Data & Storage Architecture
- **Database:** SQLAlchemy ORM backed by SQLite locally (`sqlite:///./droplab.db`) and Supabase Pro PostgreSQL in production (`DATABASE_URL` with PgBouncer/pooler `pool_pre_ping=True`).
- **Supabase Branching & Migrations:** Schema migrations live in `supabase/migrations/` with configuration in `supabase/config.toml` and idempotent preview seed data in `supabase/seed.sql`. GitHub PRs/feature branches automatically spin up isolated Supabase Preview Branches.
- **Row-Level Security (RLS) & Auth Readiness:** All 21 PostgreSQL tables enforce RLS using `SECURITY DEFINER` org/user helper functions (`current_droplab_user_id`, `current_droplab_org_id`, `is_droplab_org_admin`), with `users.auth_user_id` linked to `auth.users(id)`. Backend FastAPI services use `SUPABASE_SERVICE_ROLE_KEY` for trusted operations.
- **Permanent Asset Storage:** `StorageManager` in `services/ai-worker/orchestrator.py` downloads generated images and uploads them to the `droplab-assets` Supabase Storage bucket (with Storage RLS policies), recording every file in `AssetStorage` (`storage_path`, `public_url`, `original_url`, `asset_type`).
- **Parental Audit Ledger:** Every credit-consuming AI generation or marketplace listing push writes an immutable record to `AuditLedger` (`org_id`, `user_id`, `action_type`, `credit_cost`, `details`, `timestamp`), surfaced in the Parent Command Center.
- **User Configuration:** Per-user UI preferences, scoped parental rules, and Adult Mode flags are stored in `AppConfig`.

## 3. Data Flow
1. **Research (Optional):** Creator uses the Personalized AI Niche Radar (`/radar/daily`, `/radar/query`), cached once per 24h in `ResearchLog`.
2. **Design & Franchise Building:** Creator builds Worlds, Brands, 3D-posed Characters, Snapshots, and Story Lab chapters in `droplab-creator`.
3. **Permanent Storage & Audit:** `AIOrchestrator` routes visuals to Imagen 3, prose to Claude 3.5 Sonnet, and lore/research to Gemini 1.5 Pro; generated images are synced via `StorageManager` to Supabase Storage and logged to `AssetStorage` and `AuditLedger`.
4. **Review & Vendor Check:** Assets respect approval flags (`require_approval`) and vendor print-zone capabilities (`/org/{org_id}/available-templates`, `/marketplaces/analyze-cost`).
5. **Listing:** `api` pushes products across 3 Marketplace Buckets (Direct API: Etsy/Amazon/eBay/TikTok; Managed All-in-One: KDP/Merch/Redbubble/Teepublic; POD Developer APIs: Printify/Printful + Web E-Commerce feeds).

## 4. Development Standards
- **API First:** Use Pydantic models for all request/response schemas in FastAPI.
- **Type Safety:** Use Pydantic (Python) and TypeScript for all data structures.
- **Testing:** Verify DB model compilation, API startup, and frontend TypeScript checks before merging feature branches.
