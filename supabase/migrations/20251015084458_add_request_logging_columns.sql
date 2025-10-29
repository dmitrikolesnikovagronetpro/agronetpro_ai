/*
  # Add Request Logging Columns to measurement_import_sessions
  
  1. New Columns
    - `request_statuses` (text, nullable) - HTTP status codes for each request
    - `auth_headers` (text, nullable) - Authorization headers used (partially masked)
    - `request_timestamps` (text, nullable) - Timestamps for each request
    
  2. Purpose
    - Provide simple text-based logging of all request details
    - Enable easy debugging of TTN API communication
    - Complement existing request_logs JSONB and request_urls columns
    
  3. Format
    - All columns use newline separation (\n) to align with request_urls
    - Each line corresponds to the same request across all columns
    - Auth headers are partially masked for security
*/

-- Add request_statuses column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'measurement_import_sessions' AND column_name = 'request_statuses'
  ) THEN
    ALTER TABLE measurement_import_sessions ADD COLUMN request_statuses text;
  END IF;
END $$;

-- Add auth_headers column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'measurement_import_sessions' AND column_name = 'auth_headers'
  ) THEN
    ALTER TABLE measurement_import_sessions ADD COLUMN auth_headers text;
  END IF;
END $$;

-- Add request_timestamps column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'measurement_import_sessions' AND column_name = 'request_timestamps'
  ) THEN
    ALTER TABLE measurement_import_sessions ADD COLUMN request_timestamps text;
  END IF;
END $$;