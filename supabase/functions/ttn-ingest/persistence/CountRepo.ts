import { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { CountRecord } from "../utils/types.ts";

export class CountRepo {
  constructor(private supabase: SupabaseClient) {}

  async exists(deviceId: string, timestampISO: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from("sensor_measurements_count")
      .select("id")
      .eq("device_id", deviceId)
      .eq("timestamp", timestampISO)
      .maybeSingle();

    if (error && error.code !== "PGRST116") {
      throw new Error(`Count existence check error: ${error.message}`);
    }

    return data !== null;
  }

  async insert(record: CountRecord): Promise<void> {
    const { error } = await this.supabase
      .from("sensor_measurements_count")
      .insert(record);

    if (error) {
      if (error.code === "23505") {
        return;
      }
      throw new Error(`Count insert error: ${error.message}`);
    }
  }
}
