type LogLevel = "debug" | "info" | "warn" | "error";

function write(level: LogLevel, message: string, meta?: unknown): void {
  const prefix = `[${new Date().toISOString()}] ${level.toUpperCase()}`;

  if (meta === undefined) {
    console[level === "debug" ? "log" : level](`${prefix} ${message}`);
    return;
  }

  console[level === "debug" ? "log" : level](`${prefix} ${message}`, meta);
}

export const logger = {
  debug: (message: string, meta?: unknown) => write("debug", message, meta),
  info: (message: string, meta?: unknown) => write("info", message, meta),
  warn: (message: string, meta?: unknown) => write("warn", message, meta),
  error: (message: string, meta?: unknown) => write("error", message, meta),
};
