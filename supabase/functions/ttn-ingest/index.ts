import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { getAppConfig, getAppToken, getAllAppNames } from "./config/apps.ts";
import { roundToSeconds, getDefaultAfter } from "./utils/time.ts";
import { info, error as logError } from "./utils/logging.ts";
import { TTNRequester } from "./requesters/TTNRequester.ts";
import { createSupabaseClient } from "./persistence/db.ts";
import { TempHumidityParser } from "./parsers/TempHumidityParser.ts";
import { WetLeafParser } from "./parsers/WetLeafParser.ts";
import { SoilParser } from "./parsers/SoilParser.ts";
import { DrainRainParser } from "./parsers/DrainRainParser.ts";
import { BaseParser } from "./parsers/BaseParser.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function getParserForApp(parserType: string): BaseParser {
  switch (parserType) {
    case "temp-humidity":
      return new TempHumidityParser();
    case "wetleaf":
      return new WetLeafParser();
    case "soil":
      return new SoilParser();
    case "drain-rain":
      return new DrainRainParser();
    default:
      throw new Error(`Unknown parser type: ${parserType}`);
  }
}

async function processApp(appName: string, afterParam: string | undefined) {
  info(`Processing app: ${appName}`);

  const config = getAppConfig(appName);
  const token = getAppToken(appName);
  const after = afterParam ? roundToSeconds(afterParam) : getDefaultAfter();

  info(`App: ${appName}, After: ${after}`);

  const requester = new TTNRequester();
  const response = await requester.fetch(appName, token, after);

  info(`TTN response: ${response.status} ${response.statusText}, URL: ${response.url}`);
  info(`Response preview (first 400 chars): ${response.raw.substring(0, 400)}`);

  const supabase = createSupabaseClient();
  const parser = getParserForApp(config.parserType);
  const result = await parser.parseAndPersist(response.raw, supabase);

  return {
    success: true,
    appName,
    after,
    ttnUrl: response.url,
    fetched: result.fetched,
    inserted: result.inserted,
    skipped: result.skipped,
    errors: result.errors.length > 0 ? result.errors : undefined,
    logs: parser.getLogs(),
  };
}

Deno.serve(async (req: Request) => {
  info(`${req.method} ${req.url}`);

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  if (req.method !== "GET") {
    return new Response(
      JSON.stringify({ error: "Method not allowed. Use GET." }),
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
    const url = new URL(req.url);
    const path = url.pathname;
    const afterParam = url.searchParams.get("after") || undefined;

    if (path === "/ttn-ingest/all") {
      info("Processing all apps sequentially");
      const allApps = getAllAppNames();
      const results = [];

      for (const appName of allApps) {
        try {
          const result = await processApp(appName, afterParam);
          results.push(result);
        } catch (error: any) {
          logError(`Error processing ${appName}: ${error.message}`);
          results.push({
            success: false,
            appName,
            error: error.message,
            stack: error.stack,
          });
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: "Processed all apps",
          results,
        }),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const appName = path.replace("/ttn-ingest/", "");

    if (!appName) {
      return new Response(
        JSON.stringify({ error: "App name required in path" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const result = await processApp(appName, afterParam);

    return new Response(
      JSON.stringify(result),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error: any) {
    logError(`Fatal error: ${error.message}`);
    logError(`Stack: ${error.stack}`);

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
