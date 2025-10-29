import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import * as bcrypt from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";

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

    const { data: usersWithEmptyPasswords, error: fetchError } = await supabaseAdmin
      .from("users")
      .select("id, email")
      .or("password.is.null,password.eq.");

    if (fetchError) {
      throw new Error(`Failed to fetch users: ${fetchError.message}`);
    }

    let updatedCount = 0;
    const errors: any[] = [];

    for (const user of usersWithEmptyPasswords || []) {
      try {
        const hashedPassword = await bcrypt.hash(user.email, 10);

        const { error: updateError } = await supabaseAdmin
          .from("users")
          .update({ password: hashedPassword })
          .eq("id", user.id);

        if (updateError) {
          errors.push({
            user_id: user.id,
            email: user.email,
            error: updateError.message,
          });
        } else {
          updatedCount++;
          console.log(`Hashed password for user ${user.email}`);
        }
      } catch (error: any) {
        errors.push({
          user_id: user.id,
          email: user.email,
          error: error.message,
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        updated_count: updatedCount,
        total_processed: usersWithEmptyPasswords?.length || 0,
        errors_count: errors.length,
        errors: errors.length > 0 ? errors : undefined,
        message: `Successfully hashed passwords for ${updatedCount} users`,
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error: any) {
    console.error("Error hashing passwords:", error);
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
