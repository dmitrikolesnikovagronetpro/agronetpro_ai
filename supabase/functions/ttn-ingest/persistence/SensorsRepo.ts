import { SupabaseClient } from "npm:@supabase/supabase-js@2";

export class SensorsRepo {
  constructor(private supabase: SupabaseClient) {}

  async existsByCode(deviceId: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from("sensors")
      .select("id")
      .ilike("sensor_code", deviceId)
      .maybeSingle();

    if (error) {
      throw new Error(`Sensor lookup error: ${error.message}`);
    }

    return data !== null;
  }
}
