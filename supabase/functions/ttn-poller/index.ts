import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const ttnAppId = Deno.env.get('TTN_APP_ID');
    const ttnApiKey = Deno.env.get('TTN_API_KEY');

    if (!ttnAppId || !ttnApiKey) {
      return new Response(
        JSON.stringify({ 
          error: 'TTN credentials not configured',
          message: 'Please configure TTN_APP_ID and TTN_API_KEY environment variables'
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { data: sensors } = await supabase
      .from('sensors')
      .select('id, device_eui')
      .not('device_eui', 'is', null)
      .eq('status', 'active');

    if (!sensors || sensors.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No sensors to poll' }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    let processedCount = 0;
    const errors: string[] = [];

    for (const sensor of sensors) {
      try {
        const response = await fetch(
          `https://nam1.cloud.thethings.network/api/v3/as/applications/${ttnAppId}/devices/${sensor.device_eui}/packages/storage/uplink_message`,
          {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${ttnApiKey}`,
              'Accept': 'application/json',
            },
          }
        );

        if (!response.ok) {
          errors.push(`Failed to fetch data for ${sensor.device_eui}: ${response.status}`);
          continue;
        }

        const data = await response.json();
        
        if (!data.result || !data.result.uplink_messages) {
          continue;
        }

        for (const message of data.result.uplink_messages) {
          if (!message.decoded_payload) continue;

          const { data: existing } = await supabase
            .from('sensor_readings')
            .select('id')
            .eq('sensor_id', sensor.id)
            .eq('received_at', message.received_at)
            .maybeSingle();

          if (existing) continue;

          const payload = message.decoded_payload;
          const { error: insertError, data: reading } = await supabase
            .from('sensor_readings')
            .insert({
              sensor_id: sensor.id,
              reading_data: payload,
              temperature: payload.temperature || null,
              humidity: payload.humidity || null,
              soil_moisture: payload.soil_moisture || null,
              received_at: message.received_at,
            })
            .select('id')
            .single();

          if (!insertError && reading) {
            await evaluateAlarms(supabase, sensor.id, reading.id, payload);
            processedCount++;
          }
        }
      } catch (error: any) {
        errors.push(`Error processing ${sensor.device_eui}: ${error.message}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: processedCount,
        errors: errors.length > 0 ? errors : undefined,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Error in TTN poller:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

async function evaluateAlarms(
  supabase: any,
  sensorId: string,
  readingId: string,
  payload: any
) {
  const { data: rules } = await supabase
    .from('alarm_rules')
    .select('*')
    .eq('sensor_id', sensorId)
    .eq('is_active', true);

  if (!rules || rules.length === 0) return;

  for (const rule of rules) {
    const value = payload[rule.parameter_name];
    if (value === undefined || value === null) continue;

    let triggered = false;

    switch (rule.operator) {
      case 'greater_than':
        triggered = value > rule.threshold_value;
        break;
      case 'less_than':
        triggered = value < rule.threshold_value;
        break;
      case 'equals':
        triggered = value === rule.threshold_value;
        break;
    }

    if (triggered) {
      await supabase.from('alarms').insert({
        alarm_rule_id: rule.id,
        sensor_reading_id: readingId,
        actual_value: value,
      });
    }
  }
}
