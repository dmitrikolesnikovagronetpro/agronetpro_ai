import { warn } from "./logging.ts";

export function parseLineDelimitedJSON(raw: string): any[] {
  const lines = raw.trim().split("\n").filter(line => line.trim());
  const results: any[] = [];

  for (let i = 0; i < lines.length; i++) {
    try {
      const parsed = JSON.parse(lines[i]);
      results.push(parsed);
    } catch (error) {
      warn(`Failed to parse JSON line ${i + 1}: ${error}`);
    }
  }

  return results;
}
