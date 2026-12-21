-- =============================================================================
-- Fix PostgreSQL Table Grants & Non-Recursive RLS Helpers (varchar/uuid safe)
-- =============================================================================

-- 1. Grant schema, table, and sequence privileges to Supabase API roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated, service_role;

-- 2. SECURITY DEFINER RLS helper functions (safe for both UUID and VARCHAR auth_user_id)
CREATE OR REPLACE FUNCTION public.current_droplab_user_id()
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.users WHERE auth_user_id::text = auth.uid()::text LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_droplab_org_id()
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT org_id FROM public.users WHERE auth_user_id::text = auth.uid()::text LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_droplab_org_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE auth_user_id::text = auth.uid()::text AND role = 'admin'
  );
$$;

-- 3. Enable RLS and ensure non-recursive policies on users, organizations, and app_configs
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_select_org" ON public.users;
DROP POLICY IF EXISTS "users_select_own_or_org" ON public.users;
CREATE POLICY "users_select_own_or_org"
  ON public.users FOR SELECT
  TO authenticated
  USING (
    auth_user_id::text = auth.uid()::text
    OR org_id = public.current_droplab_org_id()
  );

DROP POLICY IF EXISTS "orgs_select_own" ON public.organizations;
CREATE POLICY "orgs_select_own"
  ON public.organizations FOR SELECT
  TO authenticated
  USING (id = public.current_droplab_org_id());

DROP POLICY IF EXISTS "app_configs_self_or_admin" ON public.app_configs;
CREATE POLICY "app_configs_self_or_admin"
  ON public.app_configs FOR ALL
  TO authenticated
  USING (
    user_id = public.current_droplab_user_id()
    OR (
      public.is_droplab_org_admin()
      AND EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = app_configs.user_id AND u.org_id = public.current_droplab_org_id()
      )
    )
  )
  WITH CHECK (
    user_id = public.current_droplab_user_id()
    OR (
      public.is_droplab_org_admin()
      AND EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = app_configs.user_id AND u.org_id = public.current_droplab_org_id()
      )
    )
  );
