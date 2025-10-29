import { supabase } from './supabase';

export interface PaginatedResponse<T> {
  records: T[];
  total: number;
  page: number;
  numberOnPage: number;
}

export interface SensorRecord {
  id: string;
  name: string | null;
  sensor_code: string;
  sensor_type: string;
  field_name: string | null;
  lora_identifier: string | null;
  battery: number | null;
  status: string;
  location_lat: number | null;
  location_lng: number | null;
}

export interface TemperatureMeasurement {
  id: number;
  device_id: string;
  timestamp: string;
  temperature_1: number | null;
  humidity: number | null;
  battery_voltage: number | null;
  sensor_name?: string;
  field_name?: string;
}

export async function fetchSensors(
  page: number = 1,
  numberOnPage: number = 50
): Promise<PaginatedResponse<SensorRecord>> {
  const offset = (page - 1) * numberOnPage;

  const { data, error, count } = await supabase
    .from('sensors')
    .select(`
      id,
      name,
      sensor_code,
      lora_identifier,
      battery,
      status,
      location_lat,
      location_lng,
      field_id,
      node_type_id,
      fields(name),
      sensor_types(name)
    `, { count: 'exact' })
    .order('name', { ascending: true })
    .range(offset, offset + numberOnPage - 1);

  if (error) {
    console.error('Error loading sensors:', error.message);
    throw error;
  }

  const mappedData = (data || []).map((sensor: any) => ({
    id: sensor.id,
    name: sensor.name,
    sensor_code: sensor.sensor_code,
    sensor_type: sensor.sensor_types?.name || 'UNKNOWN',
    field_name: sensor.fields?.name || null,
    lora_identifier: sensor.lora_identifier,
    battery: sensor.battery,
    status: sensor.status,
    location_lat: sensor.location_lat,
    location_lng: sensor.location_lng,
  }));

  return {
    records: mappedData,
    total: count || 0,
    page,
    numberOnPage,
  };
}

export async function fetchTemperatureMeasurements(
  page: number = 1,
  numberOnPage: number = 50
): Promise<PaginatedResponse<TemperatureMeasurement>> {
  const offset = (page - 1) * numberOnPage;

  const { data: measurements, error, count } = await supabase
    .from('measurements_temp_hum')
    .select('*', { count: 'exact' })
    .order('timestamp', { ascending: false })
    .range(offset, offset + numberOnPage - 1);

  if (error) {
    console.error('Error loading temperature measurements:', error.message);
    throw error;
  }

  const enrichedData = await Promise.all(
    (measurements || []).map(async (m) => {
      const { data: sensor } = await supabase
        .from('sensors')
        .select('name, field_name, sensor_type')
        .ilike('lora_identifier', m.device_id)
        .ilike('sensor_type', '%SHTTMP_SHTHUM_BLACK%')
        .maybeSingle();

      return {
        id: m.id,
        device_id: m.device_id,
        timestamp: m.timestamp,
        temperature_1: m.temperature_1,
        humidity: m.humidity,
        battery_voltage: m.battery_voltage,
        sensor_name: sensor?.name || undefined,
        field_name: sensor?.field_name || undefined,
      };
    })
  );

  const filtered = enrichedData.filter(m => m.sensor_name !== undefined);

  return {
    records: filtered,
    total: count || 0,
    page,
    numberOnPage,
  };
}

export interface TTNLoadResponse {
  success: boolean;
  appName: string;
  after: string;
  ttnUrl: string;
  fetched: number;
  inserted: number;
  skipped: number;
  errors?: any[];
  logs: string[];
}

export interface TTNLoadAllResponse {
  success: boolean;
  message: string;
  results: TTNLoadResponse[];
}

export async function loadTTN(app: string): Promise<TTNLoadResponse> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error('VITE_SUPABASE_URL not configured');
  }

  const url = `${supabaseUrl}/functions/v1/ttn-ingest/${app}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
    },
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to load from TTN: ${res.status} - ${errorText}`);
  }

  return res.json();
}

export async function loadAllTTN(): Promise<TTNLoadAllResponse> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error('VITE_SUPABASE_URL not configured');
  }

  const url = `${supabaseUrl}/functions/v1/ttn-ingest/all`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
    },
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to load all from TTN: ${res.status} - ${errorText}`);
  }

  return res.json();
}
