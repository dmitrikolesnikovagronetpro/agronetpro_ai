/*
  # Add Raw Payloads Column to measurement_import_sessions
  
  1. New Column
    - `payloads` (text, nullable) - Stores raw API response bodies from TTN
    
  2. Purpose
    - Enable debugging by storing complete raw responses from TTN API
    - Allow audit trail of exactly what data was received during each import
    - Help diagnose cases where measurements aren't being parsed or persisted
    
  3. Storage Strategy
    - For multiple API calls in one session, concatenate all responses
    - Each response separated by clear delimiters for easy parsing
    - Stores the complete JSON response body as returned by TTN
    
  4. Notes
    - Large responses are acceptable as this is for debugging purposes
    - Can be reviewed post-import to understand what data was received
    - Useful for troubleshooting missing or incorrect measurements
*/

-- Add payloads column to store raw API responses
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'measurement_import_sessions' AND column_name = 'payloads'
  ) THEN
    ALTER TABLE measurement_import_sessions ADD COLUMN payloads text;
  END IF;
END $$;