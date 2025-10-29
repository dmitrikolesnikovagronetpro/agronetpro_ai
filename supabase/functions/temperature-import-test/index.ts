import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const TEST_DATA = `{"result":{"end_device_ids":{"device_id":"A840411DAD5D5E0B"},"received_at":"2025-10-18T11:01:25.324613548Z","uplink_message":{"decoded_payload":{"BatV":3.335,"EXTI_Trigger":"FALSE","Hum_SHT":"100.0","SensorType":"BLACK","TempC_DS":"5.00","TempC_DS18B20":"0.00","TempC_SHT":"5.00","Wetness_status":"WET","Work_mode":"IIC"},"received_at":"2025-10-18T11:01:25.118782794Z"}}}
{"result":{"end_device_ids":{"device_id":"A84041847A5C2C6B"},"received_at":"2025-10-18T11:01:26.433695932Z","uplink_message":{"decoded_payload":{"BatV":3.552,"EXTI_Trigger":"FALSE","Hum_SHT":"71.9","SensorType":"BLACK","TempC_DS":"10.60","TempC_DS18B20":"2686.70","TempC_SHT":"10.60","Wetness_status":"WET","Work_mode":"IIC"},"received_at":"2025-10-18T11:01:26.227557717Z"}}}`;

interface DecodedPayload {
  BatV?: number;
  Hum_SHT?: string | number;
  TempC_DS?: string | number;
  TempC_DS18B20?: string | number;
  TempC_SHT?: number;
  Wetness_status?: string;
  [key: string]: any;
}

interface TestRecord {
  result: {
    end_device_ids: {
      device_id: string;
    };
    received_at: string;
    uplink_message: {
      decoded_payload: DecodedPayload;
      received_at: string;
    };
  };
}

interface TestResult {
  device: string;
  status: string;
  details?: any;
  reason?: string;
}

interface TestReport {
  scenario: string;
  description: string;
  parsed: number;
  persisted: number;
  failed: number;
  skipped: number;
  results: TestResult[];
}

function parseNumber(value: any): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num) || !isFinite(num)) return null;
  return num;
}

function roundToMinute(timestamp: string): string {
  const date = new Date(timestamp);
  date.setSeconds(0, 0);
  return date.toISOString();
}

async function runTemperatureImportTest(supabase: any): Promise<TestReport> {
  console.log('\n========================================');
  console.log('TEMPERATURE IMPORT LOGIC TEST');
  console.log('========================================\n');

  const records: TestRecord[] = TEST_DATA.trim().split('\n').map((line) => JSON.parse(line));

  const testReport: TestReport = {
    scenario: 'Temperature Import Logic Test',
    description: 'Verifies parsing and persistence of TTN temperature sensor data.',
    parsed: records.length,
    persisted: 0,
    failed: 0,
    skipped: 0,
    results: [],
  };

  console.log(`📋 Parsed ${records.length} test records\n`);

  for (const record of records) {
    const deviceId = record.result.end_device_ids.device_id.toLowerCase();
    const payload = record.result.uplink_message.decoded_payload;
    const receivedAt = record.result.uplink_message.received_at;
    const timestamp = roundToMinute(receivedAt);

    console.log(`🔍 Processing device: ${deviceId}`);

    try {
      const { data: sensor, error: sensorErr } = await supabase
        .from('sensors')
        .select('node_type_id, lora_identifier')
        .ilike('lora_identifier', deviceId)
        .maybeSingle();

      if (sensorErr) {
        throw new Error(`Database error: ${sensorErr.message}`);
      }

      if (!sensor) {
        throw new Error('Sensor not found in database');
      }

      if (![3, 16].includes(sensor.node_type_id)) {
        throw new Error(`Unsupported node_type_id: ${sensor.node_type_id} (expected 3 or 16 for temp/hum sensors)`);
      }

      const measurementRecord = {
        device_id: sensor.lora_identifier.toLowerCase(),
        timestamp,
        temperature_1: parseNumber(payload.TempC_SHT) ?? parseNumber(payload.TempC_DS),
        temperature_2: parseNumber(payload.TempC_DS18B20),
        humidity: parseNumber(payload.Hum_SHT),
        battery_voltage: parseNumber(payload.BatV),
        wetness_status: payload.Wetness_status || null,
        raw_payload: payload,
      };

      console.log(`   📊 Parsed data:`, {
        temp1: measurementRecord.temperature_1,
        temp2: measurementRecord.temperature_2,
        humidity: measurementRecord.humidity,
        battery: measurementRecord.battery_voltage,
      });

      const { error: insertErr } = await supabase
        .from('sensor_measurements_temp_hum')
        .insert(measurementRecord);

      if (insertErr) {
        if (insertErr.code === '23505') {
          console.log(`   ⚠️  Skipped (duplicate)\n`);
          testReport.skipped++;
          testReport.results.push({
            device: deviceId,
            status: '⚠️ Skipped (duplicate)',
            details: {
              timestamp,
              reason: 'Record already exists in database',
            },
          });
          continue;
        }
        throw new Error(`Insert error: ${insertErr.message}`);
      }

      console.log(`   ✅ Successfully inserted (matched DB sensor: ${sensor.lora_identifier})\n`);
      testReport.persisted++;
      testReport.results.push({
        device: deviceId,
        status: '✅ Inserted',
        details: {
          timestamp,
          db_sensor_id: sensor.lora_identifier,
          temperature_1: measurementRecord.temperature_1,
          temperature_2: measurementRecord.temperature_2,
          humidity: measurementRecord.humidity,
          battery_voltage: measurementRecord.battery_voltage,
          wetness_status: measurementRecord.wetness_status,
        },
      });
    } catch (err: any) {
      console.log(`   ❌ Failed: ${err.message}\n`);
      testReport.failed++;
      testReport.results.push({
        device: deviceId,
        status: '❌ Failed',
        reason: err.message,
      });
    }
  }

  console.log('========================================');
  console.log('TEST COMPLETED');
  console.log('========================================');
  console.log(`Parsed: ${testReport.parsed}`);
  console.log(`Persisted: ${testReport.persisted}`);
  console.log(`Skipped: ${testReport.skipped}`);
  console.log(`Failed: ${testReport.failed}`);
  console.log('========================================\n');

  return testReport;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    if (req.method === 'POST') {
      const testReport = await runTemperatureImportTest(supabase);

      return new Response(
        JSON.stringify(testReport),
        {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      {
        status: 405,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
