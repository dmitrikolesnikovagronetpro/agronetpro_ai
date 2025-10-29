import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface TTNPayload {
  end_device_ids: {
    device_id: string;
    dev_eui: string;
  };
  uplink_message: {
    decoded_payload: {
      temperature?: number;
      humidity?: number;
      soil_moisture?: number;
      [key: string]: any;
    };
    received_at: string;
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const payload: TTNPayload = await req.json();

    console.log('⚡ [TTN DEBUG] Full payload received:', JSON.stringify(payload, null, 2));
    console.log('⚡ [TTN DEBUG] Request headers:', JSON.stringify(Object.fromEntries(req.headers.entries()), null, 2));
    console.log('⚡ [TTN DEBUG] Request method:', req.method);
    console.log('⚡ [TTN DEBUG] Request URL:', req.url);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'DEBUG MODE: Payload received but NOT inserted into database',
        received_at: new Date().toISOString(),
        raw_payload: payload,
        parsed_data: {
          device_id: payload.end_device_ids?.device_id,
          dev_eui: payload.end_device_ids?.dev_eui,
          decoded_payload: payload.uplink_message?.decoded_payload,
          received_at: payload.uplink_message?.received_at,
        }
      }, null, 2),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('⚡ [TTN DEBUG] Error processing webhook:', error);
    console.error('⚡ [TTN DEBUG] Error stack:', error.stack);

    return new Response(
      JSON.stringify({
        error: error.message,
        stack: error.stack,
        received_at: new Date().toISOString()
      }, null, 2),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
