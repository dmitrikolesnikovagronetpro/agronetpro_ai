/*
  # Link public.users to auth.users

  1. Changes
    - Add `auth_user_id` column to `users` table to reference `auth.users.id`
    - Create index for faster lookups
    - Add foreign key constraint
  
  2. Security
    - No RLS changes needed as users table already has RLS enabled
*/

-- Add auth_user_id column to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_auth_user_id ON users(auth_user_id);

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
