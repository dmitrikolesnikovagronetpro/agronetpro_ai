import { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { BaseParser } from "./BaseParser.ts";
import { PersistResult, DrainRainPayload, CountRecord } from "../utils/types.ts";
import { CountRepo } from "../persistence/CountRepo.ts";

export class DrainRainParser extends BaseParser {
  async parseAndPersist(raw: string, supabase: SupabaseClient): Promise<PersistResult> {
    const messages = this.splitJSONL(raw);
    this.logger.info(`Parsed ${messages.length} messages from raw response`);

    const countRepo = new CountRepo(supabase);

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

        const payload = this.getPayload(msg) as DrainRainPayload | null;
        if (!payload) {
          this.logger.warn(`Message ${i + 1}: No decoded payload, skipping`);
          skipped++;
          continue;
        }

        const exists = await countRepo.exists(basic.deviceId, basic.timestamp);
        if (exists) {
          this.logger.info(`Message ${i + 1}: Duplicate (${basic.deviceId}, ${basic.timestamp}), skipping`);
          skipped++;
          continue;
        }

        const record: CountRecord = {
          device_id: basic.deviceId,
          timestamp: basic.timestamp,
          count: payload.Count || null,
          water_flow_value: payload.Water_flow_value || null,
          battery_voltage: this.normalizeBattery(payload.BatV),
          raw_payload: payload,
        };

        await countRepo.insert(record);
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
