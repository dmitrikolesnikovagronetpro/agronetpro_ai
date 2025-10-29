/*
  # Add request_urls Column to measurement_import_sessions
  
  1. Changes
    - Add `request_urls` (text, nullable) - Newline-separated list of all request URLs
    
  2. Purpose
    - Provide simple text-based storage of all URLs called during import
    - Enable easy querying and display of request history
    - Complement existing request_logs JSONB with simpler format
    
  3. Notes
    - URLs are separated by newline characters (\n)
    - Each URL includes full query parameters
    - Existing request_logs JSONB remains for detailed information
*/

-- Add request_urls column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'measurement_import_sessions' AND column_name = 'request_urls'
  ) THEN
    ALTER TABLE measurement_import_sessions ADD COLUMN request_urls text;
  END IF;
END $$;