/*
  # Make sensor_id Nullable and Add device_id Field
  
  1. Changes to `sensor_measurements` table
    - Make `sensor_id` nullable to allow storing unmatched measurements
    - Add `device_id` (text) - The device EUI or LoRa identifier from TTN
    - Drop the UNIQUE constraint on (sensor_id, timestamp)
    - Add new UNIQUE constraint on (device_id, timestamp) to prevent duplicates
  
  2. Purpose
    - Allow storing ALL measurements received from TTN, not just matched ones
    - Preserve device identity even when no sensor record exists
    - Enable historical data and future sensor matching
    
  3. Indexes
    - Add index on device_id for lookups
    - Update unique constraint to use device_id instead of sensor_id
*/

-- Drop existing unique constraint
ALTER TABLE sensor_measurements 
DROP CONSTRAINT IF EXISTS sensor_measurements_sensor_id_timestamp_key;

-- Make sensor_id nullable
ALTER TABLE sensor_measurements 
ALTER COLUMN sensor_id DROP NOT NULL;

-- Add device_id column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensor_measurements' AND column_name = 'device_id'
  ) THEN
    ALTER TABLE sensor_measurements ADD COLUMN device_id text NOT NULL DEFAULT '';
  END IF;
END $$;

-- Create new unique constraint on device_id and timestamp
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'sensor_measurements_device_id_timestamp_key'
  ) THEN
    ALTER TABLE sensor_measurements
    ADD CONSTRAINT sensor_measurements_device_id_timestamp_key 
    UNIQUE (device_id, timestamp);
  END IF;
END $$;

-- Create index on device_id
CREATE INDEX IF NOT EXISTS idx_sensor_measurements_device_id 
ON sensor_measurements(device_id);

-- Remove the default empty string constraint now that data structure is set
ALTER TABLE sensor_measurements 
ALTER COLUMN device_id DROP DEFAULT;