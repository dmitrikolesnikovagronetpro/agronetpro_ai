import { ConfigurationError } from "../utils/errors.ts";

export interface AppConfig {
  name: string;
  tokenEnvVar: string;
  parserType: "temp-humidity" | "wetleaf" | "soil" | "drain-rain";
}

export const APP_REGISTRY: Record<string, AppConfig> = {
  "temp-humidity-sensors": {
    name: "temp-humidity-sensors",
    tokenEnvVar: "TTN_TOKEN_TEMP_HUMIDITY_SENSORS",
    parserType: "temp-humidity",
  },
  "wetleaf": {
    name: "wetleaf",
    tokenEnvVar: "TTN_TOKEN_WETLEAF",
    parserType: "wetleaf",
  },
  "soilnodesv3": {
    name: "soilnodesv3",
    tokenEnvVar: "TTN_TOKEN_SOILNODESV3",
    parserType: "soil",
  },
  "drain-rain-sensors": {
    name: "drain-rain-sensors",
    tokenEnvVar: "TTN_TOKEN_DRAIN_RAIN_SENSORS",
    parserType: "drain-rain",
  },
};

export function getAppConfig(appName: string): AppConfig {
  const config = APP_REGISTRY[appName];
  if (!config) {
    throw new ConfigurationError(`Unknown app: ${appName}`);
  }
  return config;
}

const HARDCODED_TOKENS: Record<string, string> = {
  "temp-humidity-sensors": "NNSXS.K6NOV4HNRGM3ZS2QRJBV523UJCN5K7WJT27C6DI.RW5D3CZAECW7ZFQCQHULSXO3LTM2MEEHBQVP2YWRFNBGC3AOR74A",
  "soilnodesv3": "NNSXS.H7E7UPIK3HNCGLZDBKREKXSDQAQUNLDVLFLLEWQ.OWV42WJOU6HJTVRM5K7OYTZVAQ6O365J2NWCBFGKMW37ESQV3CSA",
  "wetleaf": "NNSXS.7AWZW6XPYBHNVZXQ35676VONYYIRPIEHWMTUBOQ.RDAAS5N4GLSMQ6KV7MJXY5GJOKHMPWSE2GEGUUVZW3T6PWOVTRTA",
  "drain-rain-sensors": "NNSXS.D4NOJIM3CTN6ULMCCHQZAKJIG65MYUD5ZDP3ZQI.LFPK5XWY2DZYHKNDT7VKROZXIB5O3CY6Z5XZOHFCDDV7LECNZEDA",
};

export function getAppToken(appName: string): string {
  const config = getAppConfig(appName);

  let token = Deno.env.get(config.tokenEnvVar);

  if (!token && HARDCODED_TOKENS[appName]) {
    token = HARDCODED_TOKENS[appName];
  }

  if (!token) {
    throw new ConfigurationError(`Missing token for app ${appName}: ${config.tokenEnvVar} not set and no hardcoded fallback available`);
  }

  return token;
}

export function getAllAppNames(): string[] {
  return Object.keys(APP_REGISTRY);
}
