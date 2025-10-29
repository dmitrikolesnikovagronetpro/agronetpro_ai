import { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { PersistResult, TTNMessage } from "../utils/types.ts";
import { parseLineDelimitedJSON } from "../utils/jsonl.ts";
import { roundToSeconds } from "../utils/time.ts";
import { normalizeBattery } from "../utils/battery.ts";
import { LogCollector } from "../utils/logging.ts";

export abstract class BaseParser {
  protected logger: LogCollector;

  constructor() {
    this.logger = new LogCollector();
  }

  abstract parseAndPersist(raw: string, supabase: SupabaseClient): Promise<PersistResult>;

  protected splitJSONL(raw: string): any[] {
    return parseLineDelimitedJSON(raw);
  }

  protected roundToSeconds(rawISO: string): string {
    return roundToSeconds(rawISO);
  }

  protected normalizeBattery(value: unknown): number | null {
    return normalizeBattery(value);
  }

  protected extractBasicFields(msg: any): { deviceId: string; timestamp: string } | null {
    try {
      const ttnMsg = msg as TTNMessage;
      const deviceId = ttnMsg.result.end_device_ids.device_id;
      const receivedAt = ttnMsg.result.received_at;
      const timestamp = this.roundToSeconds(receivedAt);

      return { deviceId, timestamp };
    } catch (error) {
      this.logger.warn(`Failed to extract basic fields: ${error}`);
      return null;
    }
  }

  protected getPayload(msg: any): Record<string, any> | null {
    try {
      const ttnMsg = msg as TTNMessage;
      return ttnMsg.result.uplink_message.decoded_payload || null;
    } catch {
      return null;
    }
  }

  getLogs(): string[] {
    return this.logger.getLogs();
  }
}
