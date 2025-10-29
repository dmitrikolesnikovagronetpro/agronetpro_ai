/*
  # Create Sensor Measurements Table

  1. New Tables
    - `sensor_measurements`
      - `id` (uuid, primary key) - Unique measurement ID
      - `sensor_id` (uuid, foreign key to sensors) - Reference to sensor
      - `timestamp` (timestamptz) - Measurement timestamp rounded to minute
      - `soil_temperature` (numeric, nullable) - Soil temperature in Celsius
      - `soil_moisture` (numeric, nullable) - Soil moisture percentage
      - `soil_conductivity` (numeric, nullable) - Soil EC value
      - `air_temperature` (numeric, nullable) - Air temperature in Celsius
      - `air_humidity` (numeric, nullable) - Air humidity percentage
      - `battery_voltage` (numeric, nullable) - Battery voltage
      - `sensor_type` (text, nullable) - Sensor type from payload
      - `source_application` (text) - Source TTI application name
      - `raw_payload` (jsonb, nullable) - Full decoded payload for reference
      - `created_at` (timestamptz) - When record was created
      - UNIQUE constraint on (sensor_id, timestamp) to prevent duplicates

    - `measurement_import_sessions`
      - `id` (uuid, primary key) - Session ID
      - `status` (text) - Status: 'in_progress', 'completed', 'failed'
      - `applications_processed` (jsonb) - Array of processed apps with stats
      - `total_parsed` (integer) - Total measurements parsed
      - `total_persisted` (integer) - Total measurements saved
      - `started_at` (timestamptz) - When import started
      - `completed_at` (timestamptz, nullable) - When import completed
      - `error_message` (text, nullable) - Error message if failed
      - `last_timestamp_by_app` (jsonb) - Last retrieved timestamp per app

  2. Security
    - Enable RLS on both tables
    - Add policies for authenticated access

  3. Indexes
    - Index on sensor_id for fast lookups
    - Index on timestamp for time-based queries
    - Index on source_application for filtering by app
*/

-- Create sensor_measurements table
CREATE TABLE IF NOT EXISTS sensor_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sensor_id uuid NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  timestamp timestamptz NOT NULL,
  soil_temperature numeric,
  soil_moisture numeric,
  soil_conductivity numeric,
  air_temperature numeric,
  air_humidity numeric,
  battery_voltage numeric,
  sensor_type text,
  source_application text NOT NULL,
  raw_payload jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(sensor_id, timestamp)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_sensor_measurements_sensor_id ON sensor_measurements(sensor_id);
CREATE INDEX IF NOT EXISTS idx_sensor_measurements_timestamp ON sensor_measurements(timestamp);
CREATE INDEX IF NOT EXISTS idx_sensor_measurements_source_app ON sensor_measurements(source_application);
CREATE INDEX IF NOT EXISTS idx_sensor_measurements_sensor_timestamp ON sensor_measurements(sensor_id, timestamp DESC);

-- Enable RLS
ALTER TABLE sensor_measurements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read measurements"
  ON sensor_measurements FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can manage measurements"
  ON sensor_measurements FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Create measurement_import_sessions table
CREATE TABLE IF NOT EXISTS measurement_import_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'in_progress',
  applications_processed jsonb DEFAULT '[]'::jsonb,
  total_parsed integer DEFAULT 0,
  total_persisted integer DEFAULT 0,
  started_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  error_message text,
  last_timestamp_by_app jsonb DEFAULT '{}'::jsonb
);

-- Enable RLS
ALTER TABLE measurement_import_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read measurement sessions"
  ON measurement_import_sessions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can manage measurement sessions"
  ON measurement_import_sessions FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);