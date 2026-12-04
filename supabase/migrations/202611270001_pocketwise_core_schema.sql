-- =============================================================================
-- Migration: 202611270001_pocketwise_core_schema.sql
-- Purpose  : Create core PocketWise tables (profiles, expenses, budgets,
--            savings_goals) with strict constraints, indexes, triggers,
--            least-privilege grants, and Row Level Security (RLS).
-- Safety   : Non-destructive & idempotent. Does not drop tables or delete data.
-- =============================================================================

BEGIN;

-- Ensure pgcrypto is available for gen_random_uuid() (pre-installed on Supabase)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Helper Trigger Functions
-- -----------------------------------------------------------------------------

-- Automatically keep updated_at current on row updates
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Defense-in-depth: block ownership reassignment even for privileged/bypass paths
CREATE OR REPLACE FUNCTION public.prevent_user_id_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Ownership (user_id) cannot be changed after creation.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_profile_id_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Profile ownership (id) cannot be changed after creation.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Table: public.profiles
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_display_name_length_chk
    CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 50)
);

COMMENT ON TABLE public.profiles IS
  'PocketWise student profile linked 1:1 with auth.users.';

DROP TRIGGER IF EXISTS trg_profiles_set_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_prevent_id_change ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_id_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_id_change();

-- Safe automatic profile creation trigger on auth.users signup
-- Follows Supabase recommendations: SECURITY DEFINER + empty search_path +
-- safe exception handling so signup in auth.users is never blocked.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_raw_name text;
  v_clean_name text;
BEGIN
  v_raw_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(btrim(split_part(COALESCE(NEW.email, ''), '@', 1)), ''),
    'Student'
  );
  v_clean_name := left(v_raw_name, 50);

  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, v_clean_name)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Never block auth signup if profile creation hits an unexpected issue
    RAISE WARNING 'public.handle_new_user() failed for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Idempotent backfill for any users who signed up before this migration ran
INSERT INTO public.profiles (id, display_name, created_at)
SELECT
  u.id,
  left(
    COALESCE(
      NULLIF(btrim(u.raw_user_meta_data ->> 'display_name'), ''),
      NULLIF(btrim(split_part(COALESCE(u.email, ''), '@', 1)), ''),
      'Student'
    ),
    50
  ),
  COALESCE(u.created_at, now())
FROM auth.users AS u
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. Table: public.expenses
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  amount numeric(12, 2) NOT NULL,
  category text NOT NULL,
  note text,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  legacy_import_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT expenses_amount_positive_chk
    CHECK (amount > 0 AND amount <= 1000000),
  CONSTRAINT expenses_category_valid_chk
    CHECK (category IN ('Food', 'Travel', 'Shopping', 'Other')),
  CONSTRAINT expenses_note_length_chk
    CHECK (note IS NULL OR char_length(note) <= 80),
  CONSTRAINT expenses_legacy_import_id_nonempty_chk
    CHECK (legacy_import_id IS NULL OR char_length(btrim(legacy_import_id)) > 0)
);

COMMENT ON TABLE public.expenses IS
  'Individual student expenses in INR matching PocketWise categories.';

CREATE INDEX IF NOT EXISTS idx_expenses_user_date
  ON public.expenses (user_id, expense_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_expenses_user_category
  ON public.expenses (user_id, category);

-- Prevents duplicate entries during future one-time localStorage cloud import
CREATE UNIQUE INDEX IF NOT EXISTS idx_expenses_user_legacy_import_unique
  ON public.expenses (user_id, legacy_import_id)
  WHERE legacy_import_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_expenses_prevent_user_id_change ON public.expenses;
CREATE TRIGGER trg_expenses_prevent_user_id_change
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_user_id_change();

-- -----------------------------------------------------------------------------
-- 4. Table: public.budgets
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  budget_month date NOT NULL,
  monthly_budget numeric(12, 2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT budgets_month_first_day_chk
    CHECK (budget_month = date_trunc('month', budget_month)::date),
  CONSTRAINT budgets_monthly_budget_positive_chk
    CHECK (monthly_budget > 0 AND monthly_budget <= 10000000),
  CONSTRAINT budgets_user_month_unique
    UNIQUE (user_id, budget_month)
);

COMMENT ON TABLE public.budgets IS
  'Monthly pocket-money budget per user, keyed by the 1st day of the calendar month (YYYY-MM-01).';

DROP TRIGGER IF EXISTS trg_budgets_set_updated_at ON public.budgets;
CREATE TRIGGER trg_budgets_set_updated_at
  BEFORE UPDATE ON public.budgets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_budgets_prevent_user_id_change ON public.budgets;
CREATE TRIGGER trg_budgets_prevent_user_id_change
  BEFORE UPDATE ON public.budgets
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_user_id_change();

-- -----------------------------------------------------------------------------
-- 5. Table: public.savings_goals
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.savings_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  goal_amount numeric(12, 2) NOT NULL,
  target_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT savings_goals_amount_nonnegative_chk
    CHECK (goal_amount >= 0 AND goal_amount <= 10000000)
);

COMMENT ON TABLE public.savings_goals IS
  'Student savings goals in INR with an optional target date.';

CREATE INDEX IF NOT EXISTS idx_savings_goals_user_updated
  ON public.savings_goals (user_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_savings_goals_set_updated_at ON public.savings_goals;
CREATE TRIGGER trg_savings_goals_set_updated_at
  BEFORE UPDATE ON public.savings_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_savings_goals_prevent_user_id_change ON public.savings_goals;
CREATE TRIGGER trg_savings_goals_prevent_user_id_change
  BEFORE UPDATE ON public.savings_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_user_id_change();

-- -----------------------------------------------------------------------------
-- 6. Explicit Role Privileges (Authenticated Only; Zero Anon / Public Access)
-- -----------------------------------------------------------------------------
REVOKE ALL ON TABLE
  public.profiles,
  public.expenses,
  public.budgets,
  public.savings_goals
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.expenses,
  public.budgets,
  public.savings_goals
TO authenticated;

-- Internal trigger functions must not be directly callable over RPC
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_user_id_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_profile_id_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. Row Level Security (RLS) Policies
-- -----------------------------------------------------------------------------

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;

-- ---- profiles ----
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = id);

-- ---- expenses ----
DROP POLICY IF EXISTS "expenses_select_own" ON public.expenses;
CREATE POLICY "expenses_select_own"
  ON public.expenses
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "expenses_insert_own" ON public.expenses;
CREATE POLICY "expenses_insert_own"
  ON public.expenses
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "expenses_update_own" ON public.expenses;
CREATE POLICY "expenses_update_own"
  ON public.expenses
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "expenses_delete_own" ON public.expenses;
CREATE POLICY "expenses_delete_own"
  ON public.expenses
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ---- budgets ----
DROP POLICY IF EXISTS "budgets_select_own" ON public.budgets;
CREATE POLICY "budgets_select_own"
  ON public.budgets
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "budgets_insert_own" ON public.budgets;
CREATE POLICY "budgets_insert_own"
  ON public.budgets
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "budgets_update_own" ON public.budgets;
CREATE POLICY "budgets_update_own"
  ON public.budgets
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "budgets_delete_own" ON public.budgets;
CREATE POLICY "budgets_delete_own"
  ON public.budgets
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ---- savings_goals ----
DROP POLICY IF EXISTS "savings_goals_select_own" ON public.savings_goals;
CREATE POLICY "savings_goals_select_own"
  ON public.savings_goals
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "savings_goals_insert_own" ON public.savings_goals;
CREATE POLICY "savings_goals_insert_own"
  ON public.savings_goals
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "savings_goals_update_own" ON public.savings_goals;
CREATE POLICY "savings_goals_update_own"
  ON public.savings_goals
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "savings_goals_delete_own" ON public.savings_goals;
CREATE POLICY "savings_goals_delete_own"
  ON public.savings_goals
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

COMMIT;
