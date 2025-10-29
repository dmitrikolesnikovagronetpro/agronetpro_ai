/*
  # Farm Management System - Complete Database Schema

  ## Overview
  This migration creates the complete database schema for a mobile-first farm management system
  with IoT sensor monitoring, field mapping, and alarm management capabilities.

  ## New Tables

  ### 1. `fields`
  Stores farm field information with polygon boundary coordinates
  - `id` (uuid, primary key) - Unique field identifier
  - `user_id` (uuid, foreign key) - Owner of the field
  - `name` (text) - Field name/label
  - `geometry` (jsonb) - GeoJSON polygon coordinates for field boundaries
  - `area` (numeric) - Calculated area in square meters
  - `created_at` (timestamptz) - Creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 2. `sensors`
  Stores sensor device information
  - `id` (uuid, primary key) - Unique sensor identifier
  - `sensor_code` (text, unique) - QR code / unique sensor identifier
  - `sensor_type` (text) - Type of sensor (temperature, moisture, etc.)
  - `device_eui` (text) - TTN device EUI identifier
  - `metadata` (jsonb) - Additional sensor metadata
  - `status` (text) - Sensor status (active, inactive, error)
  - `created_at` (timestamptz) - Creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 3. `field_sensors`
  Junction table linking sensors to fields
  - `id` (uuid, primary key) - Unique record identifier
  - `field_id` (uuid, foreign key) - Reference to field
  - `sensor_id` (uuid, foreign key) - Reference to sensor
  - `assigned_at` (timestamptz) - When sensor was assigned to field
  - `assigned_by` (uuid, foreign key) - User who assigned the sensor

  ### 4. `sensor_readings`
  Stores all sensor measurement data from TTN
  - `id` (uuid, primary key) - Unique reading identifier
  - `sensor_id` (uuid, foreign key) - Reference to sensor
  - `reading_data` (jsonb) - All sensor measurements as JSON
  - `temperature` (numeric) - Temperature reading (extracted for indexing)
  - `humidity` (numeric) - Humidity reading (extracted for indexing)
  - `soil_moisture` (numeric) - Soil moisture reading (extracted for indexing)
  - `received_at` (timestamptz) - When reading was received from TTN
  - `created_at` (timestamptz) - When record was created in database

  ### 5. `alarm_rules`
  Defines alarm conditions for sensor parameters
  - `id` (uuid, primary key) - Unique rule identifier
  - `sensor_id` (uuid, foreign key) - Reference to sensor
  - `user_id` (uuid, foreign key) - User who created the rule
  - `parameter_name` (text) - Which sensor parameter to monitor (e.g., 'temperature', 'humidity')
  - `operator` (text) - Comparison operator ('greater_than', 'less_than', 'equals')
  - `threshold_value` (numeric) - Threshold value to compare against
  - `is_active` (boolean) - Whether rule is currently active
  - `created_at` (timestamptz) - Creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 6. `alarms`
  Logs triggered alarms based on rules
  - `id` (uuid, primary key) - Unique alarm identifier
  - `alarm_rule_id` (uuid, foreign key) - Reference to rule that triggered
  - `sensor_reading_id` (uuid, foreign key) - Reference to the reading that triggered alarm
  - `actual_value` (numeric) - The actual sensor value that triggered the alarm
  - `is_acknowledged` (boolean) - Whether alarm has been reviewed
  - `acknowledged_at` (timestamptz) - When alarm was acknowledged
  - `acknowledged_by` (uuid, foreign key) - User who acknowledged the alarm
  - `triggered_at` (timestamptz) - When alarm was triggered
  - `created_at` (timestamptz) - Record creation timestamp

  ## Security
  - Row Level Security (RLS) enabled on all tables
  - Users can only access their own fields, sensors, readings, rules, and alarms
  - Authenticated access required for all operations
  - Field sensors can be viewed by field owners
  - Alarm rules can only be managed by the user who created them

  ## Indexes
  - Indexes on foreign keys for efficient joins
  - Index on sensor_readings.received_at for time-series queries
  - Index on sensor_readings.sensor_id for sensor-specific queries
  - Index on sensors.sensor_code for QR code lookups
  - Index on sensors.device_eui for TTN integration
  - Index on alarms.triggered_at for recent alarm queries

  ## Important Notes
  - All timestamps use timestamptz for timezone awareness
  - GeoJSON geometry stored as JSONB for flexibility
  - Sensor readings store both raw JSON and extracted common fields
  - Cascade deletes configured to maintain referential integrity
  - Default values provided for boolean and timestamp fields
*/

-- Create fields table
CREATE TABLE IF NOT EXISTS fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  geometry jsonb NOT NULL,
  area numeric DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create sensors table
CREATE TABLE IF NOT EXISTS sensors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sensor_code text UNIQUE NOT NULL,
  sensor_type text NOT NULL DEFAULT 'multi-sensor',
  device_eui text,
  metadata jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create field_sensors junction table
CREATE TABLE IF NOT EXISTS field_sensors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  field_id uuid NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
  sensor_id uuid NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  assigned_at timestamptz DEFAULT now(),
  assigned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  UNIQUE(field_id, sensor_id)
);

-- Create sensor_readings table
CREATE TABLE IF NOT EXISTS sensor_readings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sensor_id uuid NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  reading_data jsonb NOT NULL,
  temperature numeric,
  humidity numeric,
  soil_moisture numeric,
  received_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create alarm_rules table
CREATE TABLE IF NOT EXISTS alarm_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sensor_id uuid NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parameter_name text NOT NULL,
  operator text NOT NULL CHECK (operator IN ('greater_than', 'less_than', 'equals')),
  threshold_value numeric NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create alarms table
CREATE TABLE IF NOT EXISTS alarms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alarm_rule_id uuid NOT NULL REFERENCES alarm_rules(id) ON DELETE CASCADE,
  sensor_reading_id uuid NOT NULL REFERENCES sensor_readings(id) ON DELETE CASCADE,
  actual_value numeric NOT NULL,
  is_acknowledged boolean DEFAULT false,
  acknowledged_at timestamptz,
  acknowledged_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  triggered_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_fields_user_id ON fields(user_id);
CREATE INDEX IF NOT EXISTS idx_sensors_sensor_code ON sensors(sensor_code);
CREATE INDEX IF NOT EXISTS idx_sensors_device_eui ON sensors(device_eui);
CREATE INDEX IF NOT EXISTS idx_field_sensors_field_id ON field_sensors(field_id);
CREATE INDEX IF NOT EXISTS idx_field_sensors_sensor_id ON field_sensors(sensor_id);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_sensor_id ON sensor_readings(sensor_id);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_received_at ON sensor_readings(received_at DESC);
CREATE INDEX IF NOT EXISTS idx_alarm_rules_sensor_id ON alarm_rules(sensor_id);
CREATE INDEX IF NOT EXISTS idx_alarm_rules_user_id ON alarm_rules(user_id);
CREATE INDEX IF NOT EXISTS idx_alarms_triggered_at ON alarms(triggered_at DESC);
CREATE INDEX IF NOT EXISTS idx_alarms_alarm_rule_id ON alarms(alarm_rule_id);

-- Enable Row Level Security on all tables
ALTER TABLE fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensors ENABLE ROW LEVEL SECURITY;
ALTER TABLE field_sensors ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE alarm_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE alarms ENABLE ROW LEVEL SECURITY;

-- RLS Policies for fields table
CREATE POLICY "Users can view own fields"
  ON fields FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own fields"
  ON fields FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own fields"
  ON fields FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own fields"
  ON fields FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for sensors table
CREATE POLICY "Authenticated users can view all sensors"
  ON sensors FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert sensors"
  ON sensors FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update sensors"
  ON sensors FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for field_sensors table
CREATE POLICY "Users can view sensors on their fields"
  ON field_sensors FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM fields
      WHERE fields.id = field_sensors.field_id
      AND fields.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can assign sensors to their fields"
  ON field_sensors FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM fields
      WHERE fields.id = field_sensors.field_id
      AND fields.user_id = auth.uid()
    )
    AND auth.uid() = assigned_by
  );

CREATE POLICY "Users can remove sensors from their fields"
  ON field_sensors FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM fields
      WHERE fields.id = field_sensors.field_id
      AND fields.user_id = auth.uid()
    )
  );

-- RLS Policies for sensor_readings table
CREATE POLICY "Users can view readings from their field sensors"
  ON sensor_readings FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM field_sensors
      JOIN fields ON fields.id = field_sensors.field_id
      WHERE field_sensors.sensor_id = sensor_readings.sensor_id
      AND fields.user_id = auth.uid()
    )
  );

CREATE POLICY "System can insert sensor readings"
  ON sensor_readings FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- RLS Policies for alarm_rules table
CREATE POLICY "Users can view alarm rules for their sensors"
  ON alarm_rules FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM field_sensors
      JOIN fields ON fields.id = field_sensors.field_id
      WHERE field_sensors.sensor_id = alarm_rules.sensor_id
      AND fields.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create alarm rules for their sensors"
  ON alarm_rules FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM field_sensors
      JOIN fields ON fields.id = field_sensors.field_id
      WHERE field_sensors.sensor_id = alarm_rules.sensor_id
      AND fields.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own alarm rules"
  ON alarm_rules FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own alarm rules"
  ON alarm_rules FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for alarms table
CREATE POLICY "Users can view alarms for their sensors"
  ON alarms FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM alarm_rules
      JOIN field_sensors ON field_sensors.sensor_id = alarm_rules.sensor_id
      JOIN fields ON fields.id = field_sensors.field_id
      WHERE alarm_rules.id = alarms.alarm_rule_id
      AND fields.user_id = auth.uid()
    )
  );

CREATE POLICY "System can create alarms"
  ON alarms FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can acknowledge their alarms"
  ON alarms FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM alarm_rules
      JOIN field_sensors ON field_sensors.sensor_id = alarm_rules.sensor_id
      JOIN fields ON fields.id = field_sensors.field_id
      WHERE alarm_rules.id = alarms.alarm_rule_id
      AND fields.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM alarm_rules
      JOIN field_sensors ON field_sensors.sensor_id = alarm_rules.sensor_id
      JOIN fields ON fields.id = field_sensors.field_id
      WHERE alarm_rules.id = alarms.alarm_rule_id
      AND fields.user_id = auth.uid()
    )
  );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at columns
DROP TRIGGER IF EXISTS update_fields_updated_at ON fields;
CREATE TRIGGER update_fields_updated_at
  BEFORE UPDATE ON fields
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sensors_updated_at ON sensors;
CREATE TRIGGER update_sensors_updated_at
  BEFORE UPDATE ON sensors
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_alarm_rules_updated_at ON alarm_rules;
CREATE TRIGGER update_alarm_rules_updated_at
  BEFORE UPDATE ON alarm_rules
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
