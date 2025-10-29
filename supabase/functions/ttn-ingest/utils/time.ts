export function roundToSeconds(rawISO: string): string {
  const date = new Date(rawISO);
  date.setSeconds(date.getSeconds(), 0);
  return date.toISOString();
}

export function getDefaultAfter(): string {
  const oneHourAgo = new Date(Date.now() - 3600 * 1000);
  return roundToSeconds(oneHourAgo.toISOString());
}
