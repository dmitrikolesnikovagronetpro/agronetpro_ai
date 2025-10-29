/*
  # Change Battery Column to Double Precision

  1. Changes
    - Rename `battery` column to `battery_voltage` for clarity
    - Change data type from INTEGER to DOUBLE PRECISION to support decimal values
    - Update existing data to preserve values during migration

  2. Purpose
    - Store accurate battery voltage values like 3.26, 3.57, 4.02
    - Prevent rounding of decimal battery readings
    - Match AgronetPro API response format (float values)

  3. Example Values
    - Before: 3 (integer, rounded)
    - After: 3.26 (double precision, accurate)
*/

-- Step 1: Change battery column type to DOUBLE PRECISION
ALTER TABLE sensors
ALTER COLUMN battery TYPE DOUBLE PRECISION USING battery::DOUBLE PRECISION;

-- Step 2: Rename battery to battery_voltage for clarity (if not already renamed)
DO $$
BEGIN
  -- Check if column is named 'battery' and not 'battery_voltage'
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'battery'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'battery_voltage'
  ) THEN
    ALTER TABLE sensors RENAME COLUMN battery TO battery_voltage;
  END IF;
END $$;

-- Step 3: Add battery_voltage column if it doesn't exist (for safety)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sensors' AND column_name = 'battery_voltage'
  ) THEN
    ALTER TABLE sensors ADD COLUMN battery_voltage DOUBLE PRECISION;
  END IF;
END $$;

-- Step 4: Ensure battery_voltage is DOUBLE PRECISION
ALTER TABLE sensors
ALTER COLUMN battery_voltage TYPE DOUBLE PRECISION USING battery_voltage::DOUBLE PRECISION;
