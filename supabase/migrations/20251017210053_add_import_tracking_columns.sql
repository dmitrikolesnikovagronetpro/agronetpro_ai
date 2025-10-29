/*
  # Add Import Session Tracking Columns

  1. New Columns
    - `sensors_skipped` (integer, default 0) - Count of sensors skipped because they already exist
    - `sensors_failed` (integer, default 0) - Count of sensors that failed to insert
    - `import_details` (jsonb) - Detailed log of what happened with each sensor

  2. Purpose
    - Track why sensors from API aren't inserted into database
    - Provide visibility into duplicate sensors vs failed insertions
    - Help debug discrepancies between API count and database count
*/

-- Add sensors_skipped column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'sensors_skipped'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN sensors_skipped integer DEFAULT 0;
  END IF;
END $$;

-- Add sensors_failed column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'sensors_failed'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN sensors_failed integer DEFAULT 0;
  END IF;
END $$;

-- Add import_details column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'import_details'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN import_details jsonb DEFAULT '[]'::jsonb;
  END IF;
END $$;
