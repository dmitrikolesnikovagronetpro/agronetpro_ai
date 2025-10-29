/*
  # Add password column to users table

  1. Changes
    - Add `password` column to `users` table (nullable text field)
    - This will store bcrypt-hashed passwords for users
    - Column is nullable to support gradual migration

  2. Notes
    - This is separate from Supabase Auth passwords
    - Used for backward compatibility or custom auth logic
    - Passwords should be bcrypt hashed before storage
*/

ALTER TABLE users
ADD COLUMN IF NOT EXISTS password text;
