/*
  # Backfill sensor_id in sensor_measurements table

  1. Changes
    - Updates existing sensor_measurements records to populate sensor_id
    - Matches device_id (lowercase) to sensor_code or lora_identifier (case-insensitive)
    - Creates index for faster lookups
  
  2. Notes
    - Uses case-insensitive matching: LOWER(device_id) = LOWER(sensor_code)
    - Also checks lora_identifier as fallback
    - Only updates records where sensor_id is currently NULL
*/

-- Update sensor_id for existing measurements using case-insensitive matching
UPDATE sensor_measurements sm
SET sensor_id = s.id
FROM sensors s
WHERE sm.sensor_id IS NULL
  AND (
    LOWER(s.sensor_code) = LOWER(sm.device_id)
    OR LOWER(s.lora_identifier) = LOWER(sm.device_id)
  );

-- Create index on device_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_sensor_measurements_device_id 
  ON sensor_measurements(LOWER(device_id));

-- Create index on sensors for case-insensitive lookups
CREATE INDEX IF NOT EXISTS idx_sensors_sensor_code_lower 
  ON sensors(LOWER(sensor_code));

CREATE INDEX IF NOT EXISTS idx_sensors_lora_identifier_lower 
  ON sensors(LOWER(lora_identifier));
