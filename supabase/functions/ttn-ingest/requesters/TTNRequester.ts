import { buildTTNUrl } from "../config/constants.ts";
import { UpstreamError } from "../utils/errors.ts";

export interface TTNResponse {
  raw: string;
  url: string;
  status: number;
  statusText: string;
}

export class TTNRequester {
  async fetch(appName: string, token: string, afterISO: string): Promise<TTNResponse> {
    const url = buildTTNUrl(appName, afterISO);

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
      },
    });

    const raw = await response.text();

    if (!response.ok) {
      throw new UpstreamError(response.status, response.statusText, raw);
    }

    return {
      raw,
      url,
      status: response.status,
      statusText: response.statusText,
    };
  }
}
