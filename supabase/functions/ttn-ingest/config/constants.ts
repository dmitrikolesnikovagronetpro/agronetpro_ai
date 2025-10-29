export const TTN_BASE_URL = "https://agronet-development.eu1.cloud.thethings.industries/api/v3/as/applications";

export const TTN_QUERY_DEFAULTS = {
  limit: 999,
  field_mask: "up.uplink_message.decoded_payload",
};

export const buildTTNUrl = (appName: string, afterISO: string): string => {
  return `${TTN_BASE_URL}/${appName}/packages/storage/uplink_message?limit=${TTN_QUERY_DEFAULTS.limit}&after=${afterISO}&field_mask=${TTN_QUERY_DEFAULTS.field_mask}`;
};
