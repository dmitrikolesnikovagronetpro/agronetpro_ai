/*
  # Rename Temperature/Humidity Measurements Table
  
  1. Changes
    - Rename `sensor_measurements_temp_hum` table to `measurements_temp_hum`
    - Update all indexes to reflect new table name
    - Recreate RLS policies with proper naming
    
  2. Reason
    - Simplify naming convention for measurement tables
    - Improve consistency across the database schema
    
  3. Security
    - Maintain existing RLS policies
    - Ensure authenticated users can view measurements
    - Service role can insert measurements
*/

-- Rename the table
ALTER TABLE IF EXISTS sensor_measurements_temp_hum RENAME TO measurements_temp_hum;

-- Drop old indexes if they exist
DROP INDEX IF EXISTS idx_temp_hum_device_timestamp;
DROP INDEX IF EXISTS idx_temp_hum_timestamp;

-- Create new indexes with correct table name
CREATE INDEX IF NOT EXISTS idx_measurements_temp_hum_device_timestamp ON measurements_temp_hum(device_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_measurements_temp_hum_timestamp ON measurements_temp_hum(timestamp DESC);

-- Drop old policies
DROP POLICY IF EXISTS "Authenticated users can view all temp_hum measurements" ON measurements_temp_hum;
DROP POLICY IF EXISTS "Service role can insert temp_hum measurements" ON measurements_temp_hum;

-- Recreate RLS policies with updated names
CREATE POLICY "Authenticated users can view all measurements"
  ON measurements_temp_hum FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can insert measurements"
  ON measurements_temp_hum FOR INSERT
  TO service_role
  WITH CHECK (true);
