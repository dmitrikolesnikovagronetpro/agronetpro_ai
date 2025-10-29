/*
  # Create function for case-insensitive sensor lookup

  1. New Function
    - `find_sensor_by_device_id(search_device_id text)`
    - Returns sensor id matching device_id (case-insensitive)
    - Checks sensor_code, lora_identifier, and device_eui fields
  
  2. Purpose
    - Enable case-insensitive matching between measurements and sensors
    - Used during measurement import to link measurements to sensors
*/

CREATE OR REPLACE FUNCTION find_sensor_by_device_id(search_device_id text)
RETURNS TABLE (id uuid) AS $$
BEGIN
  RETURN QUERY
  SELECT s.id
  FROM sensors s
  WHERE LOWER(s.sensor_code) = LOWER(search_device_id)
     OR LOWER(s.lora_identifier) = LOWER(search_device_id)
     OR LOWER(s.device_eui) = LOWER(search_device_id)
  LIMIT 1;
END;
$$ LANGUAGE plpgsql STABLE;
