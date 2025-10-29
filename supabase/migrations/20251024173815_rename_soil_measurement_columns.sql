/*
  # Rename soil measurement columns to match parser expectations

  1. Changes
    - Rename `conductivity` to `soil_conductivity`
    - Rename `moisture` to `soil_moisture`
    - Rename `temperature` to `soil_temperature`
  
  2. Notes
    - These column names match what the SoilParser expects from TTN payloads
    - Maintains data integrity by renaming existing columns
    - All existing data will be preserved
*/

-- Rename columns to match parser expectations
ALTER TABLE sensor_measurements_soil 
  RENAME COLUMN conductivity TO soil_conductivity;

ALTER TABLE sensor_measurements_soil 
  RENAME COLUMN moisture TO soil_moisture;

ALTER TABLE sensor_measurements_soil 
  RENAME COLUMN temperature TO soil_temperature;