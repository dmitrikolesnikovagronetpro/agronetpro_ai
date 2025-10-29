import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const TTI_BASE_URL = 'https://agronet-development.eu1.cloud.thethings.industries/api/v3/as/applications';

const APP_CONFIGS = [
  { name: 'generalnodesv3', token: 'NNSXS.56D2KV2W772CNZNM5ZENSHCIHCMSPJM5JM6HAHA.V5WUD5GMLULOKMDOYUOIQVLAUJ3LCGDIX6FPNLF3LTE22XW3TLGA' },
  { name: 'soilnodesv3', token: 'NNSXS.H7E7UPIK3HNCGLZDBKREKXSDQAQUNLDVLFLLEWQ.OWV42WJOU6HJTVRM5K7OYTZVAQ6O365J2NWCBFGKMW37ESQV3CSA' },
  { name: 'agronet-development', token: 'NNSXS.DQCCZBH4TLMUVGCZJQX6FJFXFBYBHTFNLM7UGOA.VPGLOJG4P7NGKSMZPZRGVX4UP7OXSXCDHC3TDNVQW6WGFHYEGMAA' },
  { name: 'agronet-production', token: 'NNSXS.IJJFDX52FNZBCLBFMNB7DPCJVTEDWKHXJSPFILY.WY5QT3KU3ILFNF4KMRDCUHFFNHQNVMGFVFEBFV35VFVGR6VRZ6BQ' },
  { name: 'agronet-production-2', token: 'NNSXS.LQCTWWK4XGXN2T5F2WCHEVFZ6BHGJ6G3G5S43SI.LCHXU2B4Q2PKQJV7JLBDQ24T362DHHKPDBH4WEE76V3KXZF4RZXA' },
  { name: 'agronet-production-3', token: 'NNSXS.DGCBDLPZVHXLFHTB2IWYVJFLTUWNGXHZ3WJBQFY.IAPYGX7CBEOJF3C34E66QSVPZJMKMG7FGVYFOCWSLBTLTPPYMUDA' },
  { name: 'agronet-prod-4', token: 'NNSXS.HB5N73F542XPKTTCWLCN6NNUCZZ5B5HEO2JCFOI.XC3BGZMJQAZPPFNFZ3JFKIQXNHQVS2LHNQIGRPQNEFXCPAQO4J4Q' },
  { name: 'agronet-prod-5', token: 'NNSXS.7TQYIBM6V5UFYJVB7NTUKIMLZXBX2IR3QJQR3EQ.7CVGTFHQ4YILZSGDKUCOWL46FAJQXO5ZPIVS7RPFCIWKYFWPPTJA' },
  { name: 'agronet-prod-6', token: 'NNSXS.E2UUGRBWQQLXQZMVQNYZP5IPYFZJVLMXUTUJYAY.CKQCBZ3BPJCF53NVVITUJPULPCWL43SJODQVN4TP35GBMCZQMFAA' },
];

interface DecodedPayload {
  BatV?: number;
  SensorType?: string;
  TempC_DS18B20?: string | number;
  TempC_SHT?: number;
  TempC_DS?: number;
  Hum_SHT?: number;
  Wetness_status?: string;
  soil_conductivity?: number;
  soil_moisture?: string | number;
  soil_temperature?: string | number;
  Count?: number;
  Work_mode?: string;
  [key: string]: any;
}

interface UplinkMessage {
  end_device_ids: {
    device_id: string;
  };
  received_at: string;
  uplink_message: {
    decoded_payload: DecodedPayload;
    received_at: string;
  };
}

interface RequestLog {
  application: string;
  url: string;
  timestamp: string;
  status: number;
  measurements_received: number;
  error?: string;
}

interface FailureLog {
  app_name: string;
  device_id: string | null;
  node_type_id: number | null;
  error_reason: string;
  raw_payload: any;
  context: any;
}

function maskToken(token: string): string {
  if (token.length <= 20) return 'Bearer ***';
  return `Bearer ${token.substring(0, 10)}...${token.substring(token.length - 10)}`;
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

async function fetchTTIData(
  appName: string,
  token: string,
  afterTimestamp: string,
  limit: number = 200
): Promise<{ messages: UplinkMessage[]; requestLog: RequestLog }> {
  const url = `${TTI_BASE_URL}/${appName}/packages/storage/uplink_message?limit=${limit}&after=${afterTimestamp}&field_mask=up.uplink_message.decoded_payload`;
  const requestTimestamp = new Date().toISOString();

  const requestLog: RequestLog = {
    application: appName,
    url,
    timestamp: requestTimestamp,
    status: 0,
    measurements_received: 0,
  };

  console.log(`\n🔄 Starting import for application: ${appName}`);
  console.log(`   URL: ${url}`);
  console.log(`   Auth: ${maskToken(token)}`);

  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'text/event-stream',
      },
    });

    requestLog.status = response.status;
    console.log(`   Response: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorText = await response.text();
      requestLog.error = `${response.status} ${response.statusText}`;
      throw new Error(`TTI API error for ${appName}: ${response.status} ${response.statusText}`);
    }

    const text = await response.text();
    const messages: UplinkMessage[] = [];

    const lines = text.split('\n');
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        try {
          const jsonData = line.substring(6).trim();
          if (!jsonData) continue;
          const parsed = JSON.parse(jsonData);
          if (parsed.result) {
            messages.push(parsed.result);
          }
        } catch (e) {
          console.error(`Failed to parse line: ${line.substring(0, 100)}`);
        }
      }
    }

    if (messages.length === 0 && text.trim().length > 0) {
      const sanitized = text.replace(/}\s*{/g, '}|{').split('|');
      for (const chunk of sanitized) {
        try {
          const trimmed = chunk.trim();
          if (!trimmed) continue;
          const parsed = JSON.parse(trimmed);
          if (parsed.result) {
            messages.push(parsed.result);
          } else if (parsed.end_device_ids && parsed.uplink_message) {
            messages.push(parsed);
          }
        } catch (e) {
          console.error(`Failed to parse chunk: ${chunk.substring(0, 100)}`);
        }
      }
    }

    requestLog.measurements_received = messages.length;
    console.log(`   ✅ Parsed ${messages.length} measurements`);

    return { messages, requestLog };
  } catch (error: any) {
    if (!requestLog.error) {
      requestLog.error = error.message;
    }
    throw error;
  }
}

async function logFailure(
  supabase: any,
  appName: string,
  deviceId: string | null,
  nodeTypeId: number | null,
  reason: string,
  payload: any,
  context: any
): Promise<void> {
  try {
    await supabase.from('import_failures').insert({
      app_name: appName,
      device_id: deviceId,
      node_type_id: nodeTypeId,
      error_reason: reason,
      raw_payload: payload,
      context,
    });
  } catch (err: any) {
    console.error(`Failed to log error to database: ${err.message}`);
  }
}

async function processMeasurement(
  message: UplinkMessage,
  appName: string,
  supabase: any
): Promise<{ success: boolean; type?: string; error?: string; deviceId?: string; nodeTypeId?: number }> {
  let deviceId: string | null = null;
  let nodeTypeId: number | null = null;
  let payload: any = null;

  try {
    payload = message.uplink_message?.decoded_payload;
    deviceId = message.end_device_ids?.device_id?.toLowerCase() || null;
    const receivedAt = message.uplink_message?.received_at || message.received_at;

    if (!deviceId || !receivedAt || !payload) {
      const reason = 'Missing required fields (device_id, received_at, or payload)';
      await logFailure(supabase, appName, deviceId, null, reason, message, { stage: 'validation' });
      return { success: false, error: reason, deviceId: deviceId || undefined };
    }

    const timestamp = roundToMinute(receivedAt);

    const { data: sensor } = await supabase
      .from('sensors')
      .select('node_type_id, lora_identifier')
      .ilike('lora_identifier', deviceId)
      .maybeSingle();

    if (!sensor) {
      const reason = 'Sensor not found in database';
      await logFailure(supabase, appName, deviceId, null, reason, payload, { stage: 'lookup', timestamp });
      return { success: false, error: reason, deviceId };
    }

    nodeTypeId = sensor.node_type_id;

    if ([3, 16].includes(nodeTypeId)) {
      const { error: insertError } = await supabase
        .from('sensor_measurements_temp_hum')
        .insert({
          device_id: sensor.lora_identifier.toLowerCase(),
          timestamp,
          temperature_1: parseNumber(payload.TempC_SHT) ?? parseNumber(payload.TempC_DS),
          temperature_2: parseNumber(payload.TempC_DS18B20),
          humidity: parseNumber(payload.Hum_SHT),
          wetness_status: payload.Wetness_status || null,
          battery_voltage: parseNumber(payload.BatV),
          raw_payload: payload,
        });

      if (insertError && insertError.code !== '23505') {
        const reason = `Database insert error: ${insertError.message}`;
        await logFailure(supabase, appName, deviceId, nodeTypeId, reason, payload, {
          stage: 'insert',
          table: 'sensor_measurements_temp_hum',
          error_code: insertError.code,
          timestamp,
        });
        console.error(`   ❌ Failed [device_id=${deviceId}] reason: ${reason}`);
        return { success: false, type: 'temp_hum', error: reason, deviceId, nodeTypeId };
      }

      if (insertError?.code === '23505') {
        return { success: false, type: 'temp_hum', error: 'duplicate', deviceId, nodeTypeId };
      }

      console.log(`   ✅ Inserted [node_type_id=${nodeTypeId}] temp_hum measurement for device ${deviceId}`);
      return { success: true, type: 'temp_hum', deviceId, nodeTypeId };
    } else if (nodeTypeId === 12) {
      const { error: insertError } = await supabase
        .from('sensor_measurements_soil')
        .insert({
          device_id: sensor.lora_identifier.toLowerCase(),
          timestamp,
          moisture: parseNumber(payload.soil_moisture),
          temperature: parseNumber(payload.soil_temperature),
          conductivity: parseNumber(payload.soil_conductivity),
          battery_voltage: parseNumber(payload.BatV),
          raw_payload: payload,
        });

      if (insertError && insertError.code !== '23505') {
        const reason = `Database insert error: ${insertError.message}`;
        await logFailure(supabase, appName, deviceId, nodeTypeId, reason, payload, {
          stage: 'insert',
          table: 'sensor_measurements_soil',
          error_code: insertError.code,
          timestamp,
        });
        console.error(`   ❌ Failed [device_id=${deviceId}] reason: ${reason}`);
        return { success: false, type: 'soil', error: reason, deviceId, nodeTypeId };
      }

      if (insertError?.code === '23505') {
        return { success: false, type: 'soil', error: 'duplicate', deviceId, nodeTypeId };
      }

      console.log(`   ✅ Inserted [node_type_id=${nodeTypeId}] soil measurement for device ${deviceId}`);
      return { success: true, type: 'soil', deviceId, nodeTypeId };
    } else if ([10, 21].includes(nodeTypeId)) {
      const { error: insertError } = await supabase
        .from('sensor_measurements_count')
        .insert({
          device_id: sensor.lora_identifier.toLowerCase(),
          timestamp,
          count_value: payload.Count || null,
          temperature: parseNumber(payload.TempC_DS) ?? parseNumber(payload.TempC_DS18B20),
          battery_voltage: parseNumber(payload.BatV),
          raw_payload: payload,
        });

      if (insertError && insertError.code !== '23505') {
        const reason = `Database insert error: ${insertError.message}`;
        await logFailure(supabase, appName, deviceId, nodeTypeId, reason, payload, {
          stage: 'insert',
          table: 'sensor_measurements_count',
          error_code: insertError.code,
          timestamp,
        });
        console.error(`   ❌ Failed [device_id=${deviceId}] reason: ${reason}`);
        return { success: false, type: 'count', error: reason, deviceId, nodeTypeId };
      }

      if (insertError?.code === '23505') {
        return { success: false, type: 'count', error: 'duplicate', deviceId, nodeTypeId };
      }

      console.log(`   ✅ Inserted [node_type_id=${nodeTypeId}] count measurement for device ${deviceId}`);
      return { success: true, type: 'count', deviceId, nodeTypeId };
    }

    const reason = `Unsupported node_type_id: ${nodeTypeId}`;
    await logFailure(supabase, appName, deviceId, nodeTypeId, reason, payload, {
      stage: 'classification',
      timestamp,
    });
    console.error(`   ❌ Failed [device_id=${deviceId}] reason: ${reason}`);
    return { success: false, error: reason, deviceId, nodeTypeId };
  } catch (error: any) {
    const reason = `Unexpected error: ${error.message}`;
    await logFailure(supabase, appName, deviceId, nodeTypeId, reason, payload, {
      stage: 'processing',
      stack: error.stack?.slice(0, 500),
    });
    console.error(`   ❌ Failed [device_id=${deviceId || 'unknown'}] reason: ${reason}`);
    return { success: false, error: reason, deviceId: deviceId || undefined, nodeTypeId: nodeTypeId || undefined };
  }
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

    const url = new URL(req.url);
    const action = url.pathname.split('/').pop();

    if (action === 'start' && req.method === 'POST') {
      const body = await req.json();
      const appFilter = body.application || null;
      const limit = body.limit || 200;

      console.log('\n======================================');
      console.log('STARTING TTN MEASUREMENT IMPORT (QUEUE-BASED)');
      console.log(`Timestamp: ${new Date().toISOString()}`);
      console.log(`Application Filter: ${appFilter || 'ALL'}`);
      console.log(`Limit per app: ${limit}`);
      console.log('======================================\n');

      const { data: session, error: sessionError } = await supabase
        .from('measurement_import_sessions')
        .insert({
          status: 'in_progress',
          total_parsed: 0,
          total_persisted: 0,
          applications_processed: [],
          request_logs: [],
        })
        .select()
        .single();

      if (sessionError) throw sessionError;

      (async () => {
        try {
          let totalParsed = 0;
          let totalPersisted = 0;
          let totalSkipped = 0;
          let totalFailed = 0;
          const appsProcessed = [];
          const requestLogs: RequestLog[] = [];

          const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();

          const appsToProcess = appFilter
            ? APP_CONFIGS.filter(app => app.name === appFilter)
            : APP_CONFIGS;

          console.log(`📋 Processing ${appsToProcess.length} applications sequentially\n`);

          for (const app of appsToProcess) {
            try {
              const { messages, requestLog } = await fetchTTIData(app.name, app.token, threeHoursAgo, limit);
              requestLogs.push(requestLog);

              let appPersisted = 0;
              let appSkipped = 0;
              let appFailed = 0;
              const typeStats: Record<string, number> = {};

              for (const message of messages) {
                const result = await processMeasurement(message, app.name, supabase);

                if (result.success) {
                  appPersisted++;
                  totalPersisted++;
                  if (result.type) {
                    typeStats[result.type] = (typeStats[result.type] || 0) + 1;
                  }
                } else if (result.error?.includes('duplicate') || result.error?.includes('23505')) {
                  appSkipped++;
                  totalSkipped++;
                } else {
                  appFailed++;
                  totalFailed++;
                }

                totalParsed++;
              }

              console.log(`\n==================================`);
              console.log(`✅ Completed import for ${app.name}`);
              console.log(`   Parsed: ${messages.length}`);
              console.log(`   Persisted: ${appPersisted}`);
              console.log(`   Skipped (duplicates): ${appSkipped}`);
              console.log(`   Failed: ${appFailed}`);
              console.log(`   Type breakdown: ${JSON.stringify(typeStats)}`);
              console.log(`----------------------------------`);
              console.log(`   Total failed logged to import_failures: ${appFailed}`);
              console.log(`==================================`);

              appsProcessed.push({
                name: app.name,
                parsed: messages.length,
                persisted: appPersisted,
                skipped: appSkipped,
                failed: appFailed,
                type_stats: typeStats,
              });

              await supabase
                .from('measurement_import_sessions')
                .update({
                  total_parsed: totalParsed,
                  total_persisted: totalPersisted,
                  applications_processed: appsProcessed,
                  request_logs: requestLogs,
                })
                .eq('id', session.id);

            } catch (appError: any) {
              console.error(`\n❌ Error processing ${app.name}:`, appError.message);
              appsProcessed.push({
                name: app.name,
                error: appError.message,
              });
            }
          }

          console.log('\n======================================');
          console.log('IMPORT COMPLETED');
          console.log('======================================');
          console.log(`Total applications: ${appsToProcess.length}`);
          console.log(`Total parsed: ${totalParsed}`);
          console.log(`Total persisted: ${totalPersisted}`);
          console.log(`Total skipped: ${totalSkipped}`);
          console.log(`Total failed: ${totalFailed}`);
          console.log('--------------------------------------');
          console.log(`Total failures logged to import_failures: ${totalFailed}`);
          console.log('======================================\n');

          await supabase
            .from('measurement_import_sessions')
            .update({
              status: 'completed',
              completed_at: new Date().toISOString(),
              total_parsed: totalParsed,
              total_persisted: totalPersisted,
              request_logs: requestLogs,
            })
            .eq('id', session.id);

        } catch (error: any) {
          console.error('\n!!! IMPORT FAILED !!!');
          console.error('Error:', error.message);
          console.error('Stack:', error.stack);

          await supabase
            .from('measurement_import_sessions')
            .update({
              status: 'failed',
              error_message: `${error.message}\n\nStack: ${error.stack}`,
              completed_at: new Date().toISOString(),
            })
            .eq('id', session.id);
        }
      })();

      return new Response(
        JSON.stringify({
          message: 'Measurement import started',
          sessionId: session.id
        }),
        {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    if (action === 'progress' && req.method === 'GET') {
      const { data: latestSession } = await supabase
        .from('measurement_import_sessions')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const { count: totalTempHum } = await supabase
        .from('sensor_measurements_temp_hum')
        .select('*', { count: 'exact', head: true });

      const { count: totalSoil } = await supabase
        .from('sensor_measurements_soil')
        .select('*', { count: 'exact', head: true });

      const { count: totalCount } = await supabase
        .from('sensor_measurements_count')
        .select('*', { count: 'exact', head: true });

      return new Response(
        JSON.stringify({
          status: latestSession?.status || 'idle',
          totalParsed: latestSession?.total_parsed || 0,
          totalPersisted: latestSession?.total_persisted || 0,
          applicationsProcessed: latestSession?.applications_processed || [],
          totalInDatabase: {
            temp_hum: totalTempHum || 0,
            soil: totalSoil || 0,
            count: totalCount || 0,
            total: (totalTempHum || 0) + (totalSoil || 0) + (totalCount || 0),
          },
          errorMessage: latestSession?.error_message || null,
          requestLogs: latestSession?.request_logs || [],
        }),
        {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid endpoint' }),
      {
        status: 404,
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
