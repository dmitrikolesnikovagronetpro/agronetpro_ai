import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const AGRONET_API_URL = 'https://agronetpro.herokuapp.com/panel/filtered_sensor_list';
const AGRONET_TOKEN = 'eyJhbGciOiJIUzUxMiJ9.eyJzdWIiOiJzdXBlcl9hIiwiZXhwIjoxODQ3MTMyODE3LCJyb2xlIjoiU1VQRVJfQURNSU4iLCJ1c2VySWQiOjExOSwiY29tcGFueSI6IkZpcnN0IGNvbXBhbnkiLCJjb21wYW55SWQiOjF9.p_d2kJbHPxqOjbblwRkZXH1C8Nl3iOOKsWE6dQyDD0GqOFIZRFau4eigEaKwtAOVcu7D5G3Bc61HydmZWMe1Uw';

interface AgronetSensor {
  id: number;
  name: string;
  loraIdentifier: string;
  lat: number;
  lon: number;
  battery: number;
  creationDate: string;
  fieldId: number;
  fieldName: string;
  nodeTypeId: number;
  nodeTypeName: string;
  userName: string;
  userEmail: string;
  userId: number;
  active: boolean;
}

interface SensorType {
  id: number;
  name: string;
}

interface AgronetResponse {
  sensors: AgronetSensor[];
  sensorTypes: SensorType[];
  userId?: number;
}

function maskToken(token: string): string {
  if (token.length <= 20) return '***';
  return `${token.substring(0, 10)}...${token.substring(token.length - 10)}`;
}

async function upsertUserWithAgronetId(
  supabase: any,
  agronetUserId: number,
  userName: string | null,
  userEmail: string | null
): Promise<number | null> {
  try {
    if (!userEmail) {
      console.log(`⚠️  No email for AggronetUserId ${agronetUserId}, skipping user upsert`);
      return null;
    }

    const fallbackName = userName?.trim() || `Aggronet User ${agronetUserId}`;

    const { data: existingUser } = await supabase
      .from('users')
      .select('id, AggronetUserId, auth_user_id')
      .eq('email', userEmail)
      .maybeSingle();

    if (existingUser) {
      if (!existingUser.AggronetUserId && agronetUserId) {
        await supabase
          .from('users')
          .update({ AggronetUserId: agronetUserId })
          .eq('id', existingUser.id);

        console.log(`   🔄 Updated user ${userEmail} with AggronetUserId: ${agronetUserId}`);
      }

      if (!existingUser.auth_user_id) {
        try {
          const tempPassword = userEmail;
          const { data: authUser, error: createAuthError } = await supabase.auth.admin.createUser({
            email: userEmail,
            password: tempPassword,
            email_confirm: true,
            user_metadata: {
              name: fallbackName,
              imported_from: 'agronet',
              public_user_id: existingUser.id,
            },
          });

          if (createAuthError) {
            if (!createAuthError.message.includes('already')) {
              console.error(`⚠️  Failed to create auth account for ${userEmail}:`, createAuthError.message);
            }
          } else {
            await supabase
              .from('users')
              .update({ auth_user_id: authUser.user.id })
              .eq('id', existingUser.id);
            console.log(`   🔐 Created auth account for ${userEmail}`);
          }
        } catch (authError: any) {
          console.error(`⚠️  Auth creation error for ${userEmail}:`, authError.message);
        }
      }

      return existingUser.id;
    } else {
      let authUserId: string | null = null;

      try {
        const tempPassword = userEmail;
        const { data: authUser, error: createAuthError } = await supabase.auth.admin.createUser({
          email: userEmail,
          password: tempPassword,
          email_confirm: true,
          user_metadata: {
            name: fallbackName,
            imported_from: 'agronet',
            agronet_user_id: agronetUserId,
          },
        });

        if (createAuthError) {
          if (!createAuthError.message.includes('already')) {
            console.error(`⚠️  Failed to create auth account for ${userEmail}:`, createAuthError.message);
          }
        } else {
          authUserId = authUser.user.id;
          console.log(`   🔐 Created auth account for ${userEmail}`);
        }
      } catch (authError: any) {
        console.error(`⚠️  Auth creation error for ${userEmail}:`, authError.message);
      }

      const { data: newUser, error: insertError } = await supabase
        .from('users')
        .insert({
          email: userEmail,
          name: fallbackName,
          AggronetUserId: agronetUserId,
          origin: 'agronet',
          auth_user_id: authUserId,
        })
        .select('id')
        .single();

      if (insertError) {
        console.error(`❌ Failed to create user ${userEmail}:`, insertError.message);
        return null;
      }

      console.log(`   ✅ Created new user ${userEmail} with AggronetUserId: ${agronetUserId}`);
      return newUser.id;
    }
  } catch (error: any) {
    console.error(`❌ Error upserting user:`, error.message);
    return null;
  }
}

async function fetchAgronetPage(
  page: number,
  numberOnPage: number,
  sensorType: string,
  supabase: any,
  sessionId: string
): Promise<AgronetResponse> {
  const url = `${AGRONET_API_URL}?page=${page}&numberOnPage=${numberOnPage}&type=${sensorType}`;

  console.log(`\n🌐 Fetching page ${page} (${numberOnPage} per page, type: ${sensorType})`);
  console.log(`   URL: ${url}`);
  console.log(`   Token: ${maskToken(AGRONET_TOKEN)}`);

  const requestLog = {
    url,
    method: 'GET',
    timestamp: new Date().toISOString(),
  };

  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${AGRONET_TOKEN}`,
        'Content-Type': 'application/json',
      },
    });

    const responseText = await response.text();

    console.log(`   Response status: ${response.status}`);
    console.log(`   Response length: ${responseText.length} bytes`);

    await supabase
      .from('import_sessions')
      .update({
        request_urls: supabase.rpc('array_append', {
          arr: [],
          elem: url
        }),
        request_logs: supabase.rpc('array_append', {
          arr: [],
          elem: JSON.stringify(requestLog)
        }),
        response_payloads: supabase.rpc('array_append', {
          arr: [],
          elem: responseText.substring(0, 5000)
        })
      })
      .eq('id', sessionId);

    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}: ${responseText}`);
    }

    const data = JSON.parse(responseText);
    console.log(`   ✅ Parsed ${data.sensors?.length || 0} sensors from response`);

    return data;
  } catch (error: any) {
    console.error(`❌ Failed to fetch page ${page}:`, error.message);

    await supabase
      .from('import_sessions')
      .update({
        status: 'failed',
        error_message: error.message,
      })
      .eq('id', sessionId);

    throw error;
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
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    let body = {};
    try {
      const text = await req.text();
      if (text && text.trim()) {
        body = JSON.parse(text);
      }
    } catch (parseError: any) {
      console.error('Failed to parse request body:', parseError.message);
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Invalid JSON in request body: ' + parseError.message,
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    const { startPage = 1, endPage = 1, numberOnPage = 50, sensorType = '' } = body as any;

    console.log('\n========================================')
    console.log('AGRONET SENSOR IMPORT STARTED');
    console.log('========================================');
    console.log(`Pages: ${startPage} to ${endPage}`);
    console.log(`Per page: ${numberOnPage}`);
    console.log(`Sensor type filter: ${sensorType || 'ALL'}\n`);

    const { data: session, error: sessionError } = await supabase
      .from('import_sessions')
      .insert({
        import_type: 'agronet_sensors',
        status: 'in_progress',
        started_at: new Date().toISOString(),
        metadata: {
          startPage,
          endPage,
          numberOnPage,
          sensorType,
        },
      })
      .select()
      .single();

    if (sessionError) throw sessionError;

    const sessionId = session.id;
    let totalImported = 0;
    let totalSkipped = 0;
    let totalFailed = 0;
    const importDetails: any[] = [];
    let sensorTypesImported = false;

    for (let page = startPage; page <= endPage; page++) {
      try {
        const data = await fetchAgronetPage(page, numberOnPage, sensorType, supabase, sessionId);

        if (!data.sensors || data.sensors.length === 0) {
          console.log(`   ℹ️  No sensors on page ${page}, stopping import`);
          break;
        }

        if (!sensorTypesImported && data.sensorTypes && data.sensorTypes.length > 0) {
          console.log(`\n📝 Importing ${data.sensorTypes.length} sensor types...`);

          for (const sensorType of data.sensorTypes) {
            await supabase
              .from('sensor_types')
              .upsert(
                {
                  id: sensorType.id,
                  name: sensorType.name,
                },
                { onConflict: 'id' }
              );
          }
          sensorTypesImported = true;
        }

        for (const sensor of data.sensors) {
          const loraIdLowercase = sensor.loraIdentifier.toLowerCase();

          const sensorLog: any = {
            lora_identifier: loraIdLowercase,
            name: sensor.name,
            battery: sensor.battery,
            page: page,
            action: '',
            reason: '',
          };

          try {
            let userId: number | null = null;

            if (sensor.userId && sensor.userEmail) {
              userId = await upsertUserWithAgronetId(
                supabase,
                sensor.userId,
                sensor.userName,
                sensor.userEmail
              );
            }

            const { data: existingSensor } = await supabase
              .from('sensors')
              .select('id')
              .eq('lora_identifier', loraIdLowercase)
              .maybeSingle();

            if (existingSensor) {
              totalSkipped++;
              sensorLog.action = 'skipped';
              sensorLog.reason = 'Sensor already exists in database';
              console.log(`⏭️  Skipped: ${loraIdLowercase} (${sensor.name}) - already exists`);
            } else {
              const batteryVoltage = sensor.battery !== null && sensor.battery !== undefined
                ? parseFloat(sensor.battery as any)
                : null;

              if (batteryVoltage !== null && (typeof sensor.battery !== 'number' || isNaN(batteryVoltage))) {
                console.warn(`⚠️  Battery value invalid for sensor ${sensor.id}:`, sensor.battery);
              }

              const { error: insertError } = await supabase.from('sensors').insert({
                external_id: sensor.id,
                sensor_code: loraIdLowercase,
                name: sensor.name,
                lora_identifier: loraIdLowercase,
                location_lat: sensor.lat,
                location_lng: sensor.lon,
                battery_voltage: batteryVoltage,
                field_id_external: sensor.fieldId?.toString(),
                field_name: sensor.fieldName,
                node_type_id: sensor.nodeTypeId,
                node_type_name: sensor.nodeTypeName,
                is_active: sensor.active,
                agronet_creation_date: sensor.creationDate,
                user_id: userId,
                sensor_type: 'AGRONET_SENSOR',
                import_source: 'agronet',
                status: sensor.active ? 'active' : 'inactive',
              });

              if (insertError) {
                totalFailed++;
                sensorLog.action = 'failed';
                sensorLog.reason = insertError.message;
                sensorLog.error_code = insertError.code;
                console.log(`❌ Failed: ${loraIdLowercase} (${sensor.name}) - ${insertError.message}`);
              } else {
                totalImported++;
                sensorLog.action = 'inserted';
                sensorLog.reason = 'Successfully inserted';
                console.log(`✅ Inserted: ${loraIdLowercase} (${sensor.name})`);
              }
            }
          } catch (sensorError: any) {
            totalFailed++;
            sensorLog.action = 'failed';
            sensorLog.reason = sensorError.message;
            console.log(`❌ Error: ${loraIdLowercase} (${sensor.name}) - ${sensorError.message}`);
          }

          importDetails.push(sensorLog);
        }

        console.log(`\n📊 Page ${page} Summary:`);
        console.log(`   Total received: ${data.sensors.length}`);
        console.log(`   Session totals so far - Inserted: ${totalImported}, Skipped: ${totalSkipped}, Failed: ${totalFailed}\n`);

        await supabase
          .from('import_sessions')
          .update({
            sensors_imported: totalImported,
            sensors_skipped: totalSkipped,
            sensors_failed: totalFailed,
            import_details: importDetails,
          })
          .eq('id', sessionId);
      } catch (pageError: any) {
        console.error(`❌ Page ${page} failed:`, pageError.message);
        totalFailed++;
      }
    }

    await supabase
      .from('import_sessions')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        sensors_imported: totalImported,
        sensors_skipped: totalSkipped,
        sensors_failed: totalFailed,
        import_details: importDetails,
      })
      .eq('id', sessionId);

    console.log('\n========================================');
    console.log('IMPORT COMPLETED');
    console.log('========================================');
    console.log(`✅ Imported: ${totalImported}`);
    console.log(`⏭️  Skipped:  ${totalSkipped}`);
    console.log(`❌ Failed:   ${totalFailed}`);
    console.log(`📊 Total:    ${totalImported + totalSkipped + totalFailed}\n`);

    return new Response(
      JSON.stringify({
        success: true,
        sessionId,
        imported: totalImported,
        skipped: totalSkipped,
        failed: totalFailed,
        details: importDetails,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('❌ Import error:', error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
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
