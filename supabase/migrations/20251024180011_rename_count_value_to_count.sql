/*
  # Rename count_value column to count in sensor_measurements_count

  1. Changes
    - Rename `count_value` to `count` to match parser expectations
  
  2. Notes
    - The table already has the required structure with device_id, timestamp, battery_voltage
    - The UNIQUE constraint on (device_id, timestamp) already exists
    - This rename ensures the CountRepo can insert data correctly
*/

-- Rename count_value to count
ALTER TABLE sensor_measurements_count 
  RENAME COLUMN count_value TO count;