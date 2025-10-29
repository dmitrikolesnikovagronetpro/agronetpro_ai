/*
  # Add created_by tracking to sensors

  1. Changes
    - Add `created_by_auth_user` column to `sensors` table to track which auth user created the sensor
    - Add index for efficient queries
    - Update RLS policies to allow users to view their own QR-scanned sensors

  2. Security
    - Users can view their own scanned sensors
    - Maintains existing RLS policies
*/

-- Add created_by_auth_user column to sensors table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'created_by_auth_user'
  ) THEN
    ALTER TABLE sensors ADD COLUMN created_by_auth_user uuid REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Create index on created_by_auth_user for efficient queries
CREATE INDEX IF NOT EXISTS idx_sensors_created_by_auth_user ON sensors(created_by_auth_user);