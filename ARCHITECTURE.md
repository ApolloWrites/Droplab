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
1. **Research (Optional):** Creator uses the Personalized AI Niche Radar (`/radar/daily`, `/radar/query`), cached once per 24h in `ResearchLog`, with one-click handoff to the Merch Canvas.
2. **Unified Studio Workspace & Ephemeral Draft Flow:** `droplab-creator` lands directly in a modular Studio Workspace featuring a Light Youthful default theme (with persistent Dark Studio toggle via `AppConfig.ui_settings`), collapsible Universe Tree explorer, central creation canvas (2D Animated Character Stage, POD Merch Mockup Canvas with Design Boundary & Business Eye, Two-Page Story Spread, Brand/World Forge), right AI Co-Pilot panel, and bottom Draft/Page filmstrip.
3. **Draft → Fine-Tune → Approve & Save:** First generations and multimodal image-to-image refinements hit `POST /ai/draft-image` (`persist=False`), returning ephemeral base64 previews without polluting PostgreSQL or Supabase Storage. Only when the user clicks **Approve & Save** are bytes persisted via `StorageManager` to `droplab-assets`, recorded in `AssetStorage`/`AuditLedger`, and saved to the Universe Tree (`POST /characters/create`, `POST /designs/save`, `POST /books/save`, `POST /brands/create`, `POST /worlds/forge`, or Pydantic `PATCH`/`DELETE` endpoints when editing saved items).
4. **AI Routing:** `AIOrchestrator` routes live visuals and image-to-image edits to `gemini-nano-banana-3`, story prose to Claude (`claude-sonnet-5-6`), and world lore/market research to Gemini Flash (`gemini-flash-latest`).
5. **Review & Vendor Check:** Assets respect approval flags (`require_approval`) and vendor print-zone capabilities (`/org/{org_id}/available-templates`, `/marketplaces/analyze-cost`).
6. **Listing:** `api` pushes products across 3 Marketplace Buckets (Direct API: Etsy/Amazon/eBay/TikTok; Managed All-in-One: KDP/Merch/Redbubble/Teepublic; POD Developer APIs: Printify/Printful + Web E-Commerce feeds).

## 4. Development Standards
- **API First:** Use Pydantic models for all request/response schemas in FastAPI.
- **Type Safety:** Use Pydantic (Python) and TypeScript for all data structures.
- **Testing:** Verify DB model compilation, API startup, and frontend TypeScript checks before merging feature branches.
