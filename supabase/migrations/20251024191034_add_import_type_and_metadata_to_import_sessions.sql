/*
  # Add import_type and metadata columns to import_sessions

  1. Changes
    - Add `import_type` column (text) to track the type of import (e.g., 'agronet_sensors')
    - Add `metadata` column (jsonb) to store additional import configuration data
  
  2. Notes
    - These columns are needed by the agronet-import edge function
    - import_type helps identify what kind of import was performed
    - metadata stores configuration like startPage, endPage, numberOnPage, sensorType
*/

-- Add import_type column
ALTER TABLE import_sessions 
  ADD COLUMN IF NOT EXISTS import_type text;

-- Add metadata column
ALTER TABLE import_sessions 
  ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;