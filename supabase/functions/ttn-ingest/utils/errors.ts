export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequestError";
  }
}

export class UpstreamError extends Error {
  public statusCode: number;
  public statusText: string;
  public body: string;

  constructor(statusCode: number, statusText: string, body: string) {
    super(`Upstream error: ${statusCode} ${statusText}`);
    this.name = "UpstreamError";
    this.statusCode = statusCode;
    this.statusText = statusText;
    this.body = body;
  }
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}
