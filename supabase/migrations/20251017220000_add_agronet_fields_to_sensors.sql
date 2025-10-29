/*
  # Add AgronetPro API Fields to Sensors Table

  1. New Columns
    - `external_id` (integer) - The sensor ID from AgronetPro API
    - `node_type_name` (text) - The sensor type name from AgronetPro (e.g., "SOIL_MOISTURE_SENSOR")
    - `is_active` (boolean, default true) - Whether sensor is active in AgronetPro
    - `agronet_creation_date` (timestamptz) - When sensor was created in AgronetPro

  2. Purpose
    - Store complete sensor data from AgronetPro API
    - Enable tracking of sensor status across systems
    - Maintain reference to original AgronetPro sensor ID
    - Track sensor lifecycle from original creation date

  3. Indexes
    - Add index on external_id for fast lookups by AgronetPro ID
*/

-- Add external_id column (AgronetPro sensor ID)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'external_id'
  ) THEN
    ALTER TABLE sensors ADD COLUMN external_id integer;
  END IF;
END $$;

-- Add node_type_name column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'node_type_name'
  ) THEN
    ALTER TABLE sensors ADD COLUMN node_type_name text;
  END IF;
END $$;

-- Add is_active column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'is_active'
  ) THEN
    ALTER TABLE sensors ADD COLUMN is_active boolean DEFAULT true;
  END IF;
END $$;

-- Add agronet_creation_date column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'agronet_creation_date'
  ) THEN
    ALTER TABLE sensors ADD COLUMN agronet_creation_date timestamptz;
  END IF;
END $$;

-- Create index on external_id for fast lookups
CREATE INDEX IF NOT EXISTS idx_sensors_external_id ON sensors(external_id);

-- Create index on is_active for filtering
CREATE INDEX IF NOT EXISTS idx_sensors_is_active ON sensors(is_active);
