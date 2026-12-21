-- =============================================================================
-- DropLab Seed Data (Idempotent for Supabase Branching & Local Dev)
-- =============================================================================

-- 1. Default Subscription Plans
INSERT INTO public.subscription_plans (id, name, max_seats, monthly_ai_credits, price_monthly)
VALUES
  (1, 'Basic', 2, 50, 19.99),
  (2, 'Pro', 5, 200, 49.99),
  (3, 'Family', 10, 500, 89.99)
ON CONFLICT (name) DO NOTHING;

-- 2. Default Demo Family Organization & Accounts (useful for Preview Branches)
INSERT INTO public.organizations (id, name, plan_id, ai_credit_balance)
VALUES (1, 'DropLab Family Studio', 2, 100)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.users (id, org_id, email, username, full_name, role, require_approval, is_active, age, interests)
VALUES
  (1, 1, 'parent@droplab.local', 'parent', 'Parent Admin', 'admin', FALSE, TRUE, 38, '["t-shirts", "books"]'::jsonb),
  (2, 1, 'sky@droplab.local', 'sky', 'Sky Creator', 'creator', TRUE, TRUE, 11, '["coloring books", "stickers", "characters"]'::jsonb)
ON CONFLICT (id) DO NOTHING;

UPDATE public.organizations
SET owner_id = 1
WHERE id = 1 AND owner_id IS NULL;

INSERT INTO public.app_configs (user_id, ui_settings, parental_controls, adult_mode_enabled)
VALUES
  (1, '{"theme": "light"}'::jsonb, '{}'::jsonb, TRUE),
  (2, '{"theme": "bubbly"}'::jsonb, '{"require_design_approval": true}'::jsonb, FALSE)
ON CONFLICT (user_id) DO NOTHING;

-- 3. Sync Identity Sequences so subsequent inserts start cleanly after seeded IDs
SELECT setval(pg_get_serial_sequence('public.subscription_plans', 'id'), COALESCE((SELECT MAX(id) FROM public.subscription_plans), 1), TRUE);
SELECT setval(pg_get_serial_sequence('public.organizations', 'id'), COALESCE((SELECT MAX(id) FROM public.organizations), 1), TRUE);
SELECT setval(pg_get_serial_sequence('public.users', 'id'), COALESCE((SELECT MAX(id) FROM public.users), 1), TRUE);
SELECT setval(pg_get_serial_sequence('public.app_configs', 'id'), COALESCE((SELECT MAX(id) FROM public.app_configs), 1), TRUE);
