export interface TTNMessage {
  result: {
    end_device_ids: {
      device_id: string;
    };
    received_at: string;
    uplink_message: {
      decoded_payload?: Record<string, any>;
    };
  };
}

export interface TempHumidityPayload {
  TempC_SHT?: number;
  Hum_SHT?: number;
  BatV?: number;
}

export interface WetLeafPayload {
  Leaf_Temperature?: number;
  Leaf_Moisture?: number;
  BatV?: number;
}

export interface SoilPayload {
  SensorType?: string;
  EC?: number;
  soil_conductivity?: number;
  soil_moisture?: number;
  soil_ph?: number;
  soil_temperature?: number;
  BatV?: number;
}

export interface DrainRainPayload {
  Count?: number;
  Water_flow_value?: number;
  BatV?: number;
}

export interface PersistResult {
  fetched: number;
  inserted: number;
  skipped: number;
  errors: any[];
}

export interface TempHumRecord {
  device_id: string;
  timestamp: string;
  temperature_1?: number | null;
  humidity?: number | null;
  battery_voltage?: number | null;
  raw_payload: Record<string, any>;
}

export interface SoilRecord {
  device_id: string;
  timestamp: string;
  soil_conductivity?: number | null;
  soil_moisture?: number | null;
  soil_ph?: number | null;
  soil_temperature?: number | null;
  battery_voltage?: number | null;
  raw_payload: Record<string, any>;
}

export interface CountRecord {
  device_id: string;
  timestamp: string;
  count?: number | null;
  water_flow_value?: number | null;
  battery_voltage?: number | null;
  raw_payload: Record<string, any>;
}
