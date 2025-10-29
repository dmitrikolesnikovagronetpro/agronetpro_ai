const logPrefix = (level: string) => `[${level}] ${new Date().toISOString()}`;

export function info(msg: string): void {
  console.log(`${logPrefix("INFO")} ${msg}`);
}

export function warn(msg: string): void {
  console.warn(`${logPrefix("WARN")} ${msg}`);
}

export function error(msg: string): void {
  console.error(`${logPrefix("ERROR")} ${msg}`);
}

export class LogCollector {
  private logs: string[] = [];

  info(msg: string): void {
    const line = `${logPrefix("INFO")} ${msg}`;
    console.log(line);
    this.logs.push(line);
  }

  warn(msg: string): void {
    const line = `${logPrefix("WARN")} ${msg}`;
    console.warn(line);
    this.logs.push(line);
  }

  error(msg: string): void {
    const line = `${logPrefix("ERROR")} ${msg}`;
    console.error(line);
    this.logs.push(line);
  }

  getLogs(): string[] {
    return this.logs;
  }
}
