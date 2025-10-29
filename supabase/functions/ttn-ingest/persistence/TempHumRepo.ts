import { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { TempHumRecord } from "../utils/types.ts";

export class TempHumRepo {
  constructor(private supabase: SupabaseClient) {}

  async exists(deviceId: string, timestampISO: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from("measurements_temp_hum")
      .select("id")
      .eq("device_id", deviceId)
      .eq("timestamp", timestampISO)
      .maybeSingle();

    if (error && error.code !== "PGRST116") {
      throw new Error(`TempHum existence check error: ${error.message}`);
    }

    return data !== null;
  }

  async insert(record: TempHumRecord): Promise<void> {
    const { error } = await this.supabase
      .from("measurements_temp_hum")
      .insert(record);

    if (error) {
      if (error.code === "23505") {
        return;
      }
      throw new Error(`TempHum insert error: ${error.message}`);
    }
  }
}
