/*
  # Add Request Logs to Measurement Import Sessions

  1. Changes
    - Add `request_logs` column to `measurement_import_sessions` table
    - Column stores detailed information about each TTI API request made during import
    - Includes: application name, URL, timestamp, status, measurements received

  2. Details
    - Type: jsonb array to store multiple request log entries
    - Default: empty array
    - Each log entry contains request metadata for debugging and tracking
*/

-- Add request_logs column to measurement_import_sessions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'measurement_import_sessions' AND column_name = 'request_logs'
  ) THEN
    ALTER TABLE measurement_import_sessions ADD COLUMN request_logs jsonb DEFAULT '[]'::jsonb;
  END IF;
END $$;