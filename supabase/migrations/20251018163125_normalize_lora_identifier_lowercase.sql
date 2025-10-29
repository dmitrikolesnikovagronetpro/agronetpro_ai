/*
  # Normalize lora_identifier to lowercase and add constraint

  1. Data Normalization
    - Convert all existing `lora_identifier` values to lowercase
    - Ensures consistency across the database

  2. Constraint Addition
    - Add CHECK constraint to enforce lowercase storage
    - Prevents future case-sensitivity issues
    - All new inserts and updates must be lowercase

  3. Rationale
    - TTN always sends device IDs in lowercase
    - PostgreSQL comparisons are case-sensitive by default
    - This eliminates the need for case-insensitive queries (.ilike)
    - Improves query performance with standard equality checks
    - Ensures data consistency across all import sources

  4. Impact
    - One-time migration to normalize existing data
    - Future inserts must comply with lowercase constraint
    - Existing queries continue to work (with .ilike for safety)
*/

UPDATE sensors
SET lora_identifier = LOWER(lora_identifier)
WHERE lora_identifier != LOWER(lora_identifier);

ALTER TABLE sensors
ADD CONSTRAINT chk_lora_identifier_lowercase 
CHECK (lora_identifier = LOWER(lora_identifier));