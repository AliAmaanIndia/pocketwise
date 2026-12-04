-- =============================================================================
-- Verification Test Suite: rls_and_constraints_test.sql
-- Purpose : Verify cross-user RLS isolation, anonymous access denial,
--           ownership immutability, profile auto-creation trigger, and
--           all table constraints.
-- Safety  : Runs inside BEGIN ... ROLLBACK so ZERO test rows persist.
-- Usage   : Paste into Supabase SQL Editor AFTER applying the migration.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_user_a uuid := '11111111-1111-4111-8111-111111111111';
  v_user_b uuid := '22222222-2222-4222-8222-222222222222';
  v_expense_id uuid;
  v_budget_id uuid;
  v_goal_id uuid;
  v_count int;
  v_rows_affected int;
BEGIN
  -- ---------------------------------------------------------------------------
  -- 0. Create two temporary test users in auth.users (rolled back at end)
  -- ---------------------------------------------------------------------------
  INSERT INTO auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  VALUES
    (
      v_user_a,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'test-student-a@example.com',
      '{"display_name":"Student A"}'::jsonb,
      now(),
      now()
    ),
    (
      v_user_b,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'test-student-b@example.com',
      '{"display_name":"Student B"}'::jsonb,
      now(),
      now()
    );

  -- Verify handle_new_user() trigger auto-created both profiles
  SELECT count(*) INTO v_count
  FROM public.profiles
  WHERE id IN (v_user_a, v_user_b);
  ASSERT v_count = 2, format('Expected 2 auto-created profiles, got %s', v_count);

  -- ---------------------------------------------------------------------------
  -- 1. Verify ANON role is completely blocked from all 4 tables
  -- ---------------------------------------------------------------------------
  SET LOCAL ROLE anon;

  BEGIN
    PERFORM * FROM public.expenses LIMIT 1;
    RAISE EXCEPTION 'FAIL: anon should NOT be able to SELECT from expenses';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL; -- expected
  END;

  BEGIN
    PERFORM * FROM public.budgets LIMIT 1;
    RAISE EXCEPTION 'FAIL: anon should NOT be able to SELECT from budgets';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL; -- expected
  END;

  BEGIN
    PERFORM * FROM public.savings_goals LIMIT 1;
    RAISE EXCEPTION 'FAIL: anon should NOT be able to SELECT from savings_goals';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL; -- expected
  END;

  BEGIN
    PERFORM * FROM public.profiles LIMIT 1;
    RAISE EXCEPTION 'FAIL: anon should NOT be able to SELECT from profiles';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL; -- expected
  END;

  RESET ROLE;

  -- ---------------------------------------------------------------------------
  -- 2. Act as Authenticated User A: Valid CRUD + Constraint Checks
  -- ---------------------------------------------------------------------------
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text,
    true
  );

  -- Valid expense insert
  INSERT INTO public.expenses (user_id, amount, category, note, expense_date, legacy_import_id)
  VALUES (v_user_a, 150.00, 'Food', 'Canteen samosa & chai', DATE '2026-11-27', 'exp-local-1')
  RETURNING id INTO v_expense_id;

  -- Valid budget insert
  INSERT INTO public.budgets (user_id, budget_month, monthly_budget)
  VALUES (v_user_a, DATE '2026-11-01', 5000.00)
  RETURNING id INTO v_budget_id;

  -- Valid savings goal insert
  INSERT INTO public.savings_goals (user_id, goal_amount, target_date)
  VALUES (v_user_a, 1000.00, DATE '2026-12-31')
  RETURNING id INTO v_goal_id;

  -- User A can read own records
  SELECT count(*) INTO v_count FROM public.expenses WHERE id = v_expense_id;
  ASSERT v_count = 1, 'FAIL: User A should see own expense';

  SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_user_a;
  ASSERT v_count = 1, 'FAIL: User A should see own profile';

  -- Invalid insert: non-positive expense amount (0)
  BEGIN
    INSERT INTO public.expenses (user_id, amount, category)
    VALUES (v_user_a, 0, 'Food');
    RAISE EXCEPTION 'FAIL: amount = 0 should be rejected';
  EXCEPTION
    WHEN check_violation THEN NULL; -- expected
  END;

  -- Invalid insert: negative expense amount
  BEGIN
    INSERT INTO public.expenses (user_id, amount, category)
    VALUES (v_user_a, -50, 'Travel');
    RAISE EXCEPTION 'FAIL: negative amount should be rejected';
  EXCEPTION
    WHEN check_violation THEN NULL; -- expected
  END;

  -- Invalid insert: unknown category
  BEGIN
    INSERT INTO public.expenses (user_id, amount, category)
    VALUES (v_user_a, 100, 'Crypto');
    RAISE EXCEPTION 'FAIL: invalid category should be rejected';
  EXCEPTION
    WHEN check_violation THEN NULL; -- expected
  END;

  -- Invalid insert: note longer than 80 chars
  BEGIN
    INSERT INTO public.expenses (user_id, amount, category, note)
    VALUES (v_user_a, 100, 'Other', repeat('x', 81));
    RAISE EXCEPTION 'FAIL: note > 80 chars should be rejected';
  EXCEPTION
    WHEN check_violation THEN NULL; -- expected
  END;

  -- Invalid insert: duplicate legacy_import_id for same user
  BEGIN
    INSERT INTO public.expenses (user_id, amount, category, legacy_import_id)
    VALUES (v_user_a, 150, 'Food', 'exp-local-1');
    RAISE EXCEPTION 'FAIL: duplicate legacy_import_id should be rejected';
  EXCEPTION
    WHEN unique_violation THEN NULL; -- expected
  END;

  -- Invalid insert: budget_month not 1st of month
  BEGIN
    INSERT INTO public.budgets (user_id, budget_month, monthly_budget)
    VALUES (v_user_a, DATE '2026-11-15', 5000);
    RAISE EXCEPTION 'FAIL: budget_month not on 1st of month should be rejected';
  EXCEPTION
    WHEN check_violation THEN NULL; -- expected
  END;

  -- Invalid insert: duplicate user/month budget
  BEGIN
    INSERT INTO public.budgets (user_id, budget_month, monthly_budget)
    VALUES (v_user_a, DATE '2026-11-01', 6000);
    RAISE EXCEPTION 'FAIL: duplicate (user_id, budget_month) should be rejected';
  EXCEPTION
    WHEN unique_violation THEN NULL; -- expected
  END;

  -- Invalid insert: negative savings goal
  BEGIN
    INSERT INTO public.savings_goals (user_id, goal_amount)
    VALUES (v_user_a, -100);
    RAISE EXCEPTION 'FAIL: negative savings goal should be rejected';
  EXCEPTION
    WHEN check_violation THEN NULL; -- expected
  END;

  -- Ownership immutability: User A cannot reassign expense user_id to User B
  BEGIN
    UPDATE public.expenses
    SET user_id = v_user_b
    WHERE id = v_expense_id;
    RAISE EXCEPTION 'FAIL: User A should NOT be able to change user_id';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL; -- expected (trigger or RLS WITH CHECK)
  END;

  -- Ownership immutability: User A cannot reassign profile id to User B
  BEGIN
    UPDATE public.profiles
    SET id = v_user_b
    WHERE id = v_user_a;
    RAISE EXCEPTION 'FAIL: User A should NOT be able to change profile id';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL; -- expected
  END;

  -- Valid owner UPDATE on own expense & profile
  UPDATE public.expenses SET amount = 175.00 WHERE id = v_expense_id;
  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  ASSERT v_rows_affected = 1, 'FAIL: User A should be able to update own expense';

  UPDATE public.profiles SET display_name = 'Student A Updated' WHERE id = v_user_a;
  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  ASSERT v_rows_affected = 1, 'FAIL: User A should be able to update own profile';

  -- ---------------------------------------------------------------------------
  -- 3. Act as Authenticated User B: Cross-User Read/Write Isolation Checks
  -- ---------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text,
    true
  );

  -- Cross-user SELECT must return 0 rows across all 4 tables
  SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_user_a;
  ASSERT v_count = 0, 'FAIL: User B must NOT read User A profile';

  SELECT count(*) INTO v_count FROM public.expenses WHERE user_id = v_user_a;
  ASSERT v_count = 0, 'FAIL: User B must NOT read User A expenses';

  SELECT count(*) INTO v_count FROM public.budgets WHERE user_id = v_user_a;
  ASSERT v_count = 0, 'FAIL: User B must NOT read User A budgets';

  SELECT count(*) INTO v_count FROM public.savings_goals WHERE user_id = v_user_a;
  ASSERT v_count = 0, 'FAIL: User B must NOT read User A savings_goals';

  -- Cross-user INSERT spoofing User A must fail
  BEGIN
    INSERT INTO public.expenses (user_id, amount, category)
    VALUES (v_user_a, 999, 'Shopping');
    RAISE EXCEPTION 'FAIL: User B must NOT insert an expense for User A';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL; -- expected (RLS WITH CHECK)
  END;

  BEGIN
    INSERT INTO public.budgets (user_id, budget_month, monthly_budget)
    VALUES (v_user_a, DATE '2026-12-01', 9999);
    RAISE EXCEPTION 'FAIL: User B must NOT insert a budget for User A';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL; -- expected
  END;

  BEGIN
    INSERT INTO public.savings_goals (user_id, goal_amount)
    VALUES (v_user_a, 9999);
    RAISE EXCEPTION 'FAIL: User B must NOT insert a savings goal for User A';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL; -- expected
  END;

  -- Cross-user UPDATE must affect 0 rows
  UPDATE public.expenses SET amount = 9999 WHERE id = v_expense_id;
  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  ASSERT v_rows_affected = 0, 'FAIL: User B must NOT update User A expense';

  UPDATE public.budgets SET monthly_budget = 9999 WHERE id = v_budget_id;
  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  ASSERT v_rows_affected = 0, 'FAIL: User B must NOT update User A budget';

  UPDATE public.savings_goals SET goal_amount = 9999 WHERE id = v_goal_id;
  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  ASSERT v_rows_affected = 0, 'FAIL: User B must NOT update User A savings goal';

  -- Cross-user DELETE must affect 0 rows
  DELETE FROM public.expenses WHERE id = v_expense_id;
  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  ASSERT v_rows_affected = 0, 'FAIL: User B must NOT delete User A expense';

  DELETE FROM public.budgets WHERE id = v_budget_id;
  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  ASSERT v_rows_affected = 0, 'FAIL: User B must NOT delete User A budget';

  DELETE FROM public.savings_goals WHERE id = v_goal_id;
  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  ASSERT v_rows_affected = 0, 'FAIL: User B must NOT delete User A savings goal';

  RESET ROLE;

  RAISE NOTICE 'ALL POCKETWISE RLS, ANON DENIAL, OWNERSHIP, AND CONSTRAINT TESTS PASSED!';
END;
$$;

ROLLBACK;
