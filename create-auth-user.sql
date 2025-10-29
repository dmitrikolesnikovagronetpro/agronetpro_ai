-- This script uses Supabase's admin functions to create an auth user
-- Run this in Supabase SQL Editor

-- First, we need to use the auth.users table directly
-- This requires SUPERUSER privileges or service role key

DO $$
DECLARE
  new_user_id uuid;
  user_email text := 'pkrawiec@hortiteam.pl';
  user_name text := 'Paweł Krawiec';
  user_password text := 'pkrawiec@hortiteam.pl';
BEGIN
  -- Create auth user (this would normally be done via Supabase Admin API)
  -- Since we can't directly insert into auth.users from SQL, we need to use the edge function

  RAISE NOTICE 'Please use the Supabase Dashboard or the edge function to create the auth user';
  RAISE NOTICE 'Email: %', user_email;
  RAISE NOTICE 'Password: %', user_password;
END $$;
