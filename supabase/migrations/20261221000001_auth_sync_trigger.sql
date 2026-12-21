-- =============================================================================
-- Auth-to-Database Sync Trigger with Beta Discount Code Support
-- =============================================================================

-- 1. Create the sync function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  new_org_id INTEGER;
  new_user_id INTEGER;
  beta_code TEXT;
  target_plan_id INTEGER := 1; -- Default to Basic
  initial_credits INTEGER := 50; -- Default Basic credits
BEGIN
  -- Extract metadata
  beta_code := (new.raw_user_meta_data->>'discount_code');

  -- Apply Beta Code Benefits
  IF beta_code = 'DROPLAB_BETA' THEN
    target_plan_id := 2; -- Pro Plan
    initial_credits := 1000;
  END IF;

  -- 1. Create the Organization
  INSERT INTO public.organizations (name, plan_id, ai_credit_balance)
  VALUES (
    COALESCE(new.raw_user_meta_data->>'organization_name', (new.raw_user_meta_data->>'username') || '''s Lab'),
    target_plan_id,
    initial_credits
  )
  RETURNING id INTO new_org_id;

  -- 2. Create the User in public.users
  INSERT INTO public.users (
    auth_user_id,
    org_id,
    email,
    username,
    full_name,
    role,
    require_approval,
    is_active
  )
  VALUES (
    new.id,
    new_org_id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'full_name',
    'admin', -- The first user who signs up for an org is the admin
    FALSE,   -- Admin doesn't need approval
    TRUE
  )
  ON CONFLICT (auth_user_id) DO UPDATE SET
    org_id = EXCLUDED.org_id,
    email = EXCLUDED.email,
    username = EXCLUDED.username
  RETURNING id INTO new_user_id;

  -- 3. Set the Organization Owner
  UPDATE public.organizations
  SET owner_id = new_user_id
  WHERE id = new_org_id;

  -- 4. Create initial AppConfig
  INSERT INTO public.app_configs (user_id, ui_settings, parental_controls, adult_mode_enabled)
  VALUES (new_user_id, '{"theme": "light"}'::jsonb, '{}'::jsonb, FALSE)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Create the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
