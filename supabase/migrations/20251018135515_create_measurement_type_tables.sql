/*
  # Create Type-Specific Measurement Tables

  1. New Tables
    - `sensor_measurements_temp_hum`
      - For temperature, humidity, and wet leaf sensors
      - Stores TempC_SHT, TempC_DS18B20, Hum_SHT, Wetness_status
      - Used by node_type_id: 3 (SHTTMP_SHTHUM_BLACK), 16 (WET_LEAF_DRAGINO_SENSOR)
    
    - `sensor_measurements_soil`
      - For soil moisture sensors
      - Stores moisture readings
      - Used by node_type_id: 12 (SOIL_MOISTURE_SENSOR)
    
    - `sensor_measurements_count`
      - For count mode sensors (drain/rain)
      - Stores count values and temperature
      - Used by node_type_id: 10 (RAIN_COUNT_NO_TEMP), 21 (DRAIN_WATER_COUNT)

  2. Key Features
    - device_id links to sensors.lora_identifier
    - timestamp rounded to minute for consistency
    - battery_voltage as DOUBLE PRECISION for accuracy
    - raw_payload stored as JSONB for traceability
    - Unique constraint on (device_id, timestamp) to prevent duplicates

  3. Security
    - RLS enabled on all tables
    - Service role can insert measurements (for import functions)
    - Authenticated users can read all measurements
*/

-- Create sensor_measurements_temp_hum table
CREATE TABLE IF NOT EXISTS sensor_measurements_temp_hum (
  id bigserial PRIMARY KEY,
  device_id text NOT NULL,
  timestamp timestamptz NOT NULL,
  temperature_1 double precision,
  temperature_2 double precision,
  humidity double precision,
  battery_voltage double precision,
  wetness_status varchar(16),
  raw_payload jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(device_id, timestamp)
);

-- Create sensor_measurements_soil table
CREATE TABLE IF NOT EXISTS sensor_measurements_soil (
  id bigserial PRIMARY KEY,
  device_id text NOT NULL,
  timestamp timestamptz NOT NULL,
  moisture double precision,
  temperature double precision,
  conductivity double precision,
  battery_voltage double precision,
  raw_payload jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(device_id, timestamp)
);

-- Create sensor_measurements_count table
CREATE TABLE IF NOT EXISTS sensor_measurements_count (
  id bigserial PRIMARY KEY,
  device_id text NOT NULL,
  timestamp timestamptz NOT NULL,
  count_value integer,
  temperature double precision,
  battery_voltage double precision,
  raw_payload jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(device_id, timestamp)
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_temp_hum_device_timestamp ON sensor_measurements_temp_hum(device_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_temp_hum_timestamp ON sensor_measurements_temp_hum(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_soil_device_timestamp ON sensor_measurements_soil(device_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_soil_timestamp ON sensor_measurements_soil(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_count_device_timestamp ON sensor_measurements_count(device_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_count_timestamp ON sensor_measurements_count(timestamp DESC);

-- Enable RLS
ALTER TABLE sensor_measurements_temp_hum ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensor_measurements_soil ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensor_measurements_count ENABLE ROW LEVEL SECURITY;

-- RLS Policies for sensor_measurements_temp_hum
CREATE POLICY "Authenticated users can view all temp_hum measurements"
  ON sensor_measurements_temp_hum FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can insert temp_hum measurements"
  ON sensor_measurements_temp_hum FOR INSERT
  TO service_role
  WITH CHECK (true);

-- RLS Policies for sensor_measurements_soil
CREATE POLICY "Authenticated users can view all soil measurements"
  ON sensor_measurements_soil FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can insert soil measurements"
  ON sensor_measurements_soil FOR INSERT
  TO service_role
  WITH CHECK (true);

-- RLS Policies for sensor_measurements_count
CREATE POLICY "Authenticated users can view all count measurements"
  ON sensor_measurements_count FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can insert count measurements"
  ON sensor_measurements_count FOR INSERT
  TO service_role
  WITH CHECK (true);
