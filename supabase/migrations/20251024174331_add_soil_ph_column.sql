/*
  # Add soil_ph column to sensor_measurements_soil table

  1. Changes
    - Add `soil_ph` column (double precision, nullable)
  
  2. Notes
    - Column matches the SoilParser expectations for pH measurements
    - Nullable to allow measurements without pH data
*/

-- Add soil_ph column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensor_measurements_soil' AND column_name = 'soil_ph'
  ) THEN
    ALTER TABLE sensor_measurements_soil 
    ADD COLUMN soil_ph double precision;
  END IF;
END $$;