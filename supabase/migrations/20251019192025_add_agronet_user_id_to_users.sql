/*
  # Add Aggronet User ID to users table

  1. New Columns
    - `AggronetUserId` (bigint, nullable)
      - Stores the user ID from Aggronet system
      - Allows linking users between our system and Aggronet
    
    - `origin` (varchar(50), nullable)
      - Tracks where the user was created from
      - Values: 'aggronet', 'local', etc.
      - Default: null (for existing users)

  2. Changes
    - Add AggronetUserId column if not exists
    - Add origin column if not exists
    - No data loss - only extending the schema
    - Existing users will have null values initially

  3. Business Logic
    - New users from Aggronet will have both fields populated
    - Existing users can be backfilled with AggronetUserId when matched
    - Local users will have null AggronetUserId and origin='local' or null

  4. Security
    - No RLS changes needed - inherits existing user table policies
    - Columns are informational only, no sensitive data
*/

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS "AggronetUserId" BIGINT;

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS origin VARCHAR(50);

CREATE INDEX IF NOT EXISTS idx_users_agronet_user_id 
ON users("AggronetUserId") 
WHERE "AggronetUserId" IS NOT NULL;
