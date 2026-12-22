# Project Tasks

## Phase 1: Foundation 🏗️
- [x] Finalize Project Name (DropLab)
- [x] Initialize Repository and Folder Structure
- [x] Initialize Tech Stack (FastAPI & Next.js)
- [x] Design Database Schema
- [x] Database Hardening (AssetStorage, AuditLedger, AppConfig, Supabase Storage sync)
- [x] Supabase Pro Branching Setup (`supabase/config.toml`, PostgreSQL migration, RLS policies, `droplab-assets` bucket, seed data)
- [x] Subscription & Seat Management Logic (Stripe/Payment integration prep)
- [x] Multi-User Auth UI (Wire Supabase Auth login/signup to `users.auth_user_id`)

## Phase 2: Design & AI 🎨
- [x] Prototype AI Logo/Brand Generator (Logo Lab)
- [x] Multi-AI Orchestrator (Gemini Image Gen + Image-to-Image Refinement, Claude Story Engine, Gemini Flash Research)
- [x] 2D Animated Character Stage (5 animated poses, 2.5D pointer tilt, Lore-Consistent Snapshots, AI Outfit Preview/Approve)
- [x] Unified Studio Workspace (Light Youthful default + Dark Studio theme toggle, Collapsible Universe Tree, Merch Design Boundary & Business Eye, Two-Page Story Spread, Bottom Draft/Page Filmstrip)
- [x] Ephemeral Pre-Save Draft → Fine-Tune → Approve & Save Flow (zero DB pollution for scrapped drafts, click-to-edit saved tree items)
- [x] Story Lab (Chapter Writing Engine + Character-to-Story Illustration Sync)
- [x] Personalized AI Trend & Niche Radar (Daily cache + chat research)
- [x] Shared Library System (Asset sharing permissions & shared vault)
- [ ] Co-op Groups & Social Features (Friends, Groups)
- [x] Connect Live Gemini Image Endpoint (`gemini-nano-banana-3` live bytes + Supabase Storage upload)

## Phase 3: Parent & Adult Dashboard 🛡️
- [x] Auth System (Multi-role schema: Admin, Creator)
- [x] Settings: "Require Approval" toggle (Adult Mode)
- [x] Parent Command Center (Credit Management & Family Seats)
- [x] Parental Audit Ledger (Granular prompt & credit history)
- [x] Approval Workflow UI for pending designs/listings
- [x] AI Credit Enforcement (Usage Logic)
- [x] Vendor-Aware Cost Breakdown ("The Business Eye" in Quick Design)

## Phase 4: Integrations 🚀
- [x] 3-Bucket Marketplace Hub UI & DB Schema (Direct API, Managed All-in-One, POD Developer APIs, Web Feeds)
- [x] Dropshipping Educational Guide
- [ ] Real OAuth / API Credential Exchange (Printify, Printful, Etsy, Shopify)
- [ ] End-to-end "Design to Live Listing" production sync
