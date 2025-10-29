import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data: publicUsers, error: fetchError } = await supabaseAdmin
      .from("users")
      .select("id, email, name, auth_user_id")
      .is("auth_user_id", null);

    if (fetchError) {
      throw new Error(`Failed to fetch users: ${fetchError.message}`);
    }

    const results = {
      total: publicUsers?.length || 0,
      created: 0,
      already_exists: 0,
      errors: [] as any[],
    };

    for (const user of publicUsers || []) {
      try {
        const tempPassword = user.email;

        const { data: authUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: user.email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: {
            name: user.name,
            imported_from: "agronet",
            public_user_id: user.id,
          },
        });

        if (createError) {
          if (createError.message.includes("already") || createError.message.includes("User already registered")) {
            results.already_exists++;

            try {
              const { data: existingAuthUsers } = await supabaseAdmin.auth.admin.listUsers({
                page: 1,
                perPage: 1000,
              });
              const matchingUser = existingAuthUsers?.users?.find(u => u.email === user.email);

              if (matchingUser) {
                await supabaseAdmin
                  .from("users")
                  .update({ auth_user_id: matchingUser.id })
                  .eq("id", user.id);
                console.log(`Linked existing auth account for ${user.email}`);
              }
            } catch (linkError: any) {
              console.error(`Failed to link ${user.email}:`, linkError.message);
            }
          } else {
            results.errors.push({
              email: user.email,
              error: createError.message,
            });
          }
        } else if (authUser?.user) {
          await supabaseAdmin
            .from("users")
            .update({ auth_user_id: authUser.user.id })
            .eq("id", user.id);

          results.created++;
          console.log(`Created and linked auth account for ${user.email}`);
        }
      } catch (error: any) {
        results.errors.push({
          email: user.email,
          error: error.message,
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        results,
        message: `Provisioned ${results.created} auth accounts. ${results.already_exists} already existed. ${results.errors.length} errors.`,
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error: any) {
    console.error("Error provisioning users:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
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
