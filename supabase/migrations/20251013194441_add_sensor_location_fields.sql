/*
  # Add Location Fields to Sensors Table

  1. Schema Changes
    - Add `location_lat` (numeric) - Latitude coordinate where sensor is installed
    - Add `location_lng` (numeric) - Longitude coordinate where sensor is installed
    - Add `name` (text) - Human-readable name for the sensor
  
  2. Notes
    - Location fields are nullable to support existing sensors without location data
    - Coordinates will be validated at application level (lat: -90 to 90, lng: -180 to 180)
    - Name field allows users to provide descriptive labels for their sensors
    - These fields enable precise tracking of sensor deployment locations
*/

-- Add location and name columns to sensors table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'location_lat'
  ) THEN
    ALTER TABLE sensors ADD COLUMN location_lat numeric;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'location_lng'
  ) THEN
    ALTER TABLE sensors ADD COLUMN location_lng numeric;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'name'
  ) THEN
    ALTER TABLE sensors ADD COLUMN name text;
  END IF;
END $$;