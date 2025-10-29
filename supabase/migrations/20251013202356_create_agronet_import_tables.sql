/*
  # Create Agronet Import Tables

  1. New Tables
    - `sensor_types`
      - `id` (integer, primary key) - Node type ID from Agronet
      - `name` (text) - Node type name (e.g., "SHTTMP_SHTHUM_BLACK")
      - `created_at` (timestamptz) - Timestamp of creation
    
    - `users`
      - `id` (serial, primary key) - Auto-incrementing user ID
      - `email` (text, unique) - User email from Agronet
      - `name` (text) - User name from Agronet
      - `created_at` (timestamptz) - Timestamp of creation
    
    - `import_sessions`
      - `id` (uuid, primary key) - Session ID
      - `status` (text) - Status: 'in_progress', 'completed', 'failed'
      - `sensors_imported` (integer) - Count of sensors imported in this session
      - `current_page` (integer) - Current page being processed
      - `error_message` (text, nullable) - Error message if failed
      - `started_at` (timestamptz) - When import started
      - `completed_at` (timestamptz, nullable) - When import completed

  2. Changes to Existing Tables
    - Add columns to `sensors` table for Agronet integration:
      - `user_id` (integer, foreign key to users)
      - `node_type_id` (integer, foreign key to sensor_types)
      - `lora_identifier` (text, unique) - Unique LoRa ID from Agronet
      - `battery` (integer) - Battery level
      - `field_id_external` (text) - External field ID from Agronet
      - `field_name` (text) - Field name from Agronet
      - `import_source` (text) - Source of sensor: 'manual', 'agronet'

  3. Security
    - Enable RLS on all new tables
    - Add policies for authenticated access
    
  4. Indexes
    - Index on lora_identifier for fast lookups
    - Index on user email for fast lookups
*/

-- Create sensor_types table
CREATE TABLE IF NOT EXISTS sensor_types (
  id integer PRIMARY KEY,
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE sensor_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read sensor types"
  ON sensor_types FOR SELECT
  TO authenticated
  USING (true);

-- Create users table (only for Agronet users, separate from auth.users)
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  email text UNIQUE NOT NULL,
  name text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read users"
  ON users FOR SELECT
  TO authenticated
  USING (true);

-- Create import_sessions table
CREATE TABLE IF NOT EXISTS import_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'in_progress',
  sensors_imported integer DEFAULT 0,
  current_page integer DEFAULT 1,
  error_message text,
  started_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

ALTER TABLE import_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read import sessions"
  ON import_sessions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can manage import sessions"
  ON import_sessions FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Add new columns to sensors table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE sensors ADD COLUMN user_id integer REFERENCES users(id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'node_type_id'
  ) THEN
    ALTER TABLE sensors ADD COLUMN node_type_id integer REFERENCES sensor_types(id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'lora_identifier'
  ) THEN
    ALTER TABLE sensors ADD COLUMN lora_identifier text UNIQUE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'battery'
  ) THEN
    ALTER TABLE sensors ADD COLUMN battery integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'field_id_external'
  ) THEN
    ALTER TABLE sensors ADD COLUMN field_id_external text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'field_name'
  ) THEN
    ALTER TABLE sensors ADD COLUMN field_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'import_source'
  ) THEN
    ALTER TABLE sensors ADD COLUMN import_source text DEFAULT 'manual';
  END IF;
END $$;

-- Create index on lora_identifier for fast lookups
CREATE INDEX IF NOT EXISTS idx_sensors_lora_identifier ON sensors(lora_identifier);

-- Create index on user email for fast lookups
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);