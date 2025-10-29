/*
  # Add Epogenization Capability to Sensor Types
  
  1. Changes
    - Add `has_epogenization` boolean column to `sensor_types` table
    - Default value is false for existing sensor types
    - Add index for faster filtering of sensors with epogenization capability
    
  2. Initial Data
    - Set has_epogenization = true for SHTTMP_SHTHUM_BLACK (node_type_id: 3)
    - This sensor type supports epogenization functionality
    
  3. Purpose
    - Enable filtering of sensors by epogenization capability
    - Support specialized sensor list interfaces for epogenization-enabled sensors
*/

-- Add has_epogenization column to sensor_types table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensor_types' AND column_name = 'has_epogenization'
  ) THEN
    ALTER TABLE sensor_types ADD COLUMN has_epogenization boolean DEFAULT false;
  END IF;
END $$;

-- Set has_epogenization = true for SHTTMP_SHTHUM_BLACK sensor type (id: 3)
UPDATE sensor_types 
SET has_epogenization = true 
WHERE id = 3 AND name = 'SHTTMP_SHTHUM_BLACK';

-- Create index for efficient filtering by epogenization capability
CREATE INDEX IF NOT EXISTS idx_sensor_types_has_epogenization ON sensor_types(has_epogenization) WHERE has_epogenization = true;
