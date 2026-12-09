export type LogLevel = "info" | "warn" | "error";

export interface LogContext {
  requestId?: string;
  layer?: "model" | "service" | "controller";
  [key: string]: unknown;
}

function formatLogPayload(scope: string, message: string, context?: LogContext): string {
  if (!context || Object.keys(context).length === 0) {
    return `[${scope}] ${message}`;
  }
  return `[${scope}] ${message} ${JSON.stringify(context)}`;
}

export const logger = {
  info(scope: string, message: string, context?: LogContext): void {
    console.info(formatLogPayload(scope, message, context));
  },
  warn(scope: string, message: string, context?: LogContext): void {
    console.warn(formatLogPayload(scope, message, context));
  },
  error(scope: string, message: string, context?: LogContext): void {
    console.error(formatLogPayload(scope, message, context));
  },
};

export function createRequestId(): string {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
