/*
  # Create import_failures table for TTN measurement error tracking

  1. New Tables
    - `import_failures`
      - `id` (bigserial, primary key) - Auto-incrementing unique identifier
      - `app_name` (varchar) - TTN application name (e.g., generalnodesv3)
      - `device_id` (varchar) - LoRa device identifier
      - `node_type_id` (integer) - Node type if known from sensors table
      - `timestamp` (timestamptz) - When the failure occurred
      - `error_reason` (text) - Specific reason for failure
      - `raw_payload` (jsonb) - The TTN message or payload fragment
      - `context` (jsonb) - Optional metadata (stage, target table, stack trace)

  2. Indexes
    - Index on `device_id` for quick device-specific failure lookup
    - Index on `app_name` for per-application failure analysis
    - Index on `timestamp` for time-based queries

  3. Security
    - Enable RLS on `import_failures` table
    - Allow authenticated users to read failure logs
*/

CREATE TABLE IF NOT EXISTS import_failures (
  id BIGSERIAL PRIMARY KEY,
  app_name VARCHAR(64) NOT NULL,
  device_id VARCHAR(64),
  node_type_id INTEGER,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  error_reason TEXT NOT NULL,
  raw_payload JSONB,
  context JSONB
);

CREATE INDEX IF NOT EXISTS idx_import_failures_device_id ON import_failures(device_id);
CREATE INDEX IF NOT EXISTS idx_import_failures_app_name ON import_failures(app_name);
CREATE INDEX IF NOT EXISTS idx_import_failures_timestamp ON import_failures(timestamp DESC);

ALTER TABLE import_failures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read import failures"
  ON import_failures
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can insert import failures"
  ON import_failures
  FOR INSERT
  TO service_role
  WITH CHECK (true);