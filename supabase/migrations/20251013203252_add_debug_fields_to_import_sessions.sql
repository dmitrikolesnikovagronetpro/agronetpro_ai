/*
  # Add Debug Fields to Import Sessions

  1. Changes to Existing Tables
    - Add debug fields to `import_sessions` table:
      - `last_url_called` (text) - Last API URL that was called
      - `last_payload_sent` (jsonb) - Last request payload sent
      - `last_response_status` (integer) - HTTP status code of last response
      - `last_response_body` (jsonb) - Response body from last API call
      - `authorization_header_masked` (text) - Masked authorization header for debugging
      - `request_headers` (jsonb) - Full request headers (for debugging)
      - `timestamp` (timestamptz) - Timestamp of last API call

  2. Notes
    - These fields help debug API integration issues
    - Authorization tokens are masked for security
    - All fields are nullable as they're only populated on errors or when debug is enabled
*/

-- Add debug fields to import_sessions table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'last_url_called'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN last_url_called text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'last_payload_sent'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN last_payload_sent jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'last_response_status'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN last_response_status integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'last_response_body'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN last_response_body jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'authorization_header_masked'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN authorization_header_masked text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'request_headers'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN request_headers jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'import_sessions' AND column_name = 'debug_timestamp'
  ) THEN
    ALTER TABLE import_sessions ADD COLUMN debug_timestamp timestamptz;
  END IF;
END $$;