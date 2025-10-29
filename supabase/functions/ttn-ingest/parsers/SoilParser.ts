import { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { BaseParser } from "./BaseParser.ts";
import { PersistResult, SoilPayload, SoilRecord } from "../utils/types.ts";
import { SoilRepo } from "../persistence/SoilRepo.ts";

export class SoilParser extends BaseParser {
  async parseAndPersist(raw: string, supabase: SupabaseClient): Promise<PersistResult> {
    const messages = this.splitJSONL(raw);
    this.logger.info(`Parsed ${messages.length} messages from raw response`);

    const soilRepo = new SoilRepo(supabase);

    let inserted = 0;
    let skipped = 0;
    const errors: any[] = [];

    for (let i = 0; i < messages.length; i++) {
      try {
        const msg = messages[i];
        const basic = this.extractBasicFields(msg);
        if (!basic) {
          skipped++;
          continue;
        }

        const payload = this.getPayload(msg) as SoilPayload | null;
        if (!payload) {
          this.logger.warn(`Message ${i + 1}: No decoded payload, skipping`);
          skipped++;
          continue;
        }

        const exists = await soilRepo.exists(basic.deviceId, basic.timestamp);
        if (exists) {
          this.logger.info(`Message ${i + 1}: Duplicate (${basic.deviceId}, ${basic.timestamp}), skipping`);
          skipped++;
          continue;
        }

        const record: SoilRecord = {
          device_id: basic.deviceId,
          timestamp: basic.timestamp,
          soil_conductivity: payload.EC || payload.soil_conductivity || null,
          soil_moisture: payload.soil_moisture || null,
          soil_ph: payload.soil_ph || null,
          soil_temperature: payload.soil_temperature || null,
          battery_voltage: this.normalizeBattery(payload.BatV),
          raw_payload: payload,
        };

        await soilRepo.insert(record);
        this.logger.info(`Message ${i + 1}: Inserted ${basic.deviceId} at ${basic.timestamp}`);
        inserted++;
      } catch (error: any) {
        this.logger.error(`Message ${i + 1}: Error - ${error.message}`);
        errors.push({ index: i + 1, error: error.message });
      }
    }

    return {
      fetched: messages.length,
      inserted,
      skipped,
      errors,
    };
  }
}
