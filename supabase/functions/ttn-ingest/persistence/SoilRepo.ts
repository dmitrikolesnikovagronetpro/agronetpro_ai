import { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { SoilRecord } from "../utils/types.ts";

export class SoilRepo {
  constructor(private supabase: SupabaseClient) {}

  async exists(deviceId: string, timestampISO: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from("sensor_measurements_soil")
      .select("id")
      .eq("device_id", deviceId)
      .eq("timestamp", timestampISO)
      .maybeSingle();

    if (error && error.code !== "PGRST116") {
      throw new Error(`Soil existence check error: ${error.message}`);
    }

    return data !== null;
  }

  async insert(record: SoilRecord): Promise<void> {
    const { error } = await this.supabase
      .from("sensor_measurements_soil")
      .insert(record);

    if (error) {
      if (error.code === "23505") {
        return;
      }
      throw new Error(`Soil insert error: ${error.message}`);
    }
  }
}
