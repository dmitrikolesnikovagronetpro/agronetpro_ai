import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface TTNUplinkMessage {
  result: {
    end_device_ids: {
      device_id: string;
    };
    received_at: string;
    uplink_message: {
      decoded_payload?: {
        TempC_SHT?: number;
        Hum_SHT?: number;
        BatV?: number;
      };
    };
  };
}

Deno.serve(async (req: Request) => {
  console.log(`[${new Date().toISOString()}] Received ${req.method} request to load-temp-humidity-measurements`);

  if (req.method === "OPTIONS") {
    console.log("Handling OPTIONS preflight request");
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  if (req.method !== "GET" && req.method !== "POST") {
    console.error(`Method not allowed: ${req.method}`);
    return new Response(
      JSON.stringify({ error: "Method not allowed. Use GET or POST." }),
      {
        status: 405,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }

  try {
    let appName: string;
    let after: string | undefined;

    if (req.method === "GET") {
      const url = new URL(req.url);
      appName = url.searchParams.get("appName") || "temp-humidity-sensors";
      after = url.searchParams.get("after") || undefined;
      console.log(`GET request - appName: ${appName}, after: ${after || 'default (now - 1h)'}`);
    } else {
      const body = await req.json();
      appName = body.appName || "temp-humidity-sensors";
      after = body.after;
      console.log(`POST request - appName: ${appName}, after: ${after || 'default (now - 1h)'}`);
    }

    const afterTime = after || new Date(Date.now() - 3600 * 1000).toISOString();
    console.log(`Using after time: ${afterTime}`);

    const HARDCODED_TOKEN = "NNSXS.K6NOV4HNRGM3ZS2QRJBV523UJCN5K7WJT27C6DI.RW5D3CZAECW7ZFQCQHULSXO3LTM2MEEHBQVP2YWRFNBGC3AOR74A";

    const envVarName = `TTN_TOKEN_${appName.replace(/-/g, "_")}`;
    console.log(`[INFO] Token lookup for env var: ${envVarName}`);

    let ttnToken = Deno.env.get(envVarName) ||
                   Deno.env.get("TTN_TOKEN_TEMP_HUMIDITY") ||
                   Deno.env.get("TEMP_HUMIDITY_TOKEN") ||
                   HARDCODED_TOKEN;

    console.log(`[INFO] TTN token configured, length: ${ttnToken.length} characters`);

    const ttnUrl = `https://agronet-development.eu1.cloud.thethings.industries/api/v3/as/applications/${appName}/packages/storage/uplink_message?limit=999&after=${afterTime}&field_mask=up.uplink_message.decoded_payload`;
    console.log(`Fetching from TTN: ${ttnUrl}`);

    const ttnResponse = await fetch(ttnUrl, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${ttnToken}`,
      },
    });

    console.log(`TTN API response status: ${ttnResponse.status} ${ttnResponse.statusText}`);

    if (!ttnResponse.ok) {
      const errorText = await ttnResponse.text();
      console.error(`TTN API error response: ${errorText}`);
      throw new Error(`TTN API error: ${ttnResponse.status} - ${errorText}`);
    }

    const rawText = await ttnResponse.text();
    console.log(`Received ${rawText.length} bytes from TTN`);

    const lines = rawText.trim().split("\n").filter(line => line.trim());
    console.log(`Split into ${lines.length} JSON lines`);

    const messages: TTNUplinkMessage[] = [];
    for (let i = 0; i < lines.length; i++) {
      try {
        const msg = JSON.parse(lines[i]);
        messages.push(msg);
      } catch (parseError) {
        console.error(`Failed to parse line ${i + 1}:`, lines[i], parseError);
      }
    }

    console.log(`Successfully parsed ${messages.length} messages`);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    console.log(`Connecting to Supabase: ${supabaseUrl}`);

    const supabase = createClient(
      supabaseUrl!,
      supabaseKey!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    let inserted = 0;
    let skipped = 0;
    const errors: any[] = [];

    console.log(`Starting to process ${messages.length} messages...`);

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      try {
        const deviceId = msg.result.end_device_ids.device_id;
        const timestamp = msg.result.received_at;
        const payload = msg.result.uplink_message.decoded_payload;

        if (!payload) {
          console.log(`Message ${i + 1}/${messages.length}: Device ${deviceId} - No decoded payload, skipping`);
          skipped++;
          continue;
        }

        const temperature = payload.TempC_SHT;
        const humidity = payload.Hum_SHT;
        const battery = payload.BatV;

        const timestampDate = new Date(timestamp);
        timestampDate.setSeconds(0, 0);
        const roundedTimestamp = timestampDate.toISOString();

        console.log(`Message ${i + 1}/${messages.length}: Device ${deviceId} at ${roundedTimestamp} - Temp: ${temperature}°C, Humidity: ${humidity}%, Battery: ${battery}V`);

        const { error: insertError } = await supabase
          .from("measurements_temp_hum")
          .insert({
            device_id: deviceId,
            timestamp: roundedTimestamp,
            temperature_1: temperature,
            humidity: humidity,
            battery_voltage: battery,
            raw_payload: payload,
          });

        if (insertError) {
          if (insertError.code === "23505") {
            console.log(`  → Duplicate, skipped (already exists)`);
            skipped++;
          } else {
            console.error(`  → Insert error:`, insertError);
            errors.push({
              device_id: deviceId,
              timestamp: timestamp,
              error: insertError.message,
            });
          }
        } else {
          console.log(`  → Successfully inserted`);
          inserted++;
        }
      } catch (error: any) {
        console.error(`Error processing message ${i + 1}:`, error);
        errors.push({
          message: error.message,
          data: msg,
        });
      }
    }

    console.log(`Processing complete - Inserted: ${inserted}, Skipped: ${skipped}, Errors: ${errors.length}`);

    const response = {
      success: true,
      appName,
      after: afterTime,
      fetched: messages.length,
      inserted,
      skipped,
      errors: errors.length > 0 ? errors : undefined,
    };

    console.log(`Returning response:`, JSON.stringify(response, null, 2));

    return new Response(
      JSON.stringify(response),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error: any) {
    console.error("Fatal error in load-temp-humidity-measurements:", error);
    console.error("Error stack:", error.stack);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
        stack: error.stack,
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
