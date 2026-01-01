import { Effect, Logger, LogLevel, Layer, FiberId, List, type LogSpan } from "effect"

/**
 * Application logger configuration.
 * Uses Effect's built-in logging with customized formatting.
 */

// Create a custom logger that formats messages nicely
const customLogger = Logger.make(({ logLevel, message, annotations, spans, fiberId, date }) => {
  const timestamp = date.toISOString()
  const level = logLevel.label.toUpperCase().padEnd(5)
  const fiberIdStr = FiberId.threadName(fiberId)
  
  // Format annotations
  const annotationStr = Object.entries(annotations)
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
    .join(" ")

  // Format spans (trace context) - spans is a List, not an array
  const spanArray = List.toArray(spans)
  const spanStr = spanArray.length > 0 ? `[${spanArray.map((s: LogSpan.LogSpan) => s.label).join(" > ")}]` : ""

  const parts = [
    `[${timestamp}]`,
    `[${level}]`,
    `[fiber:${fiberIdStr}]`,
    spanStr,
    message,
    annotationStr,
  ].filter(Boolean)

  console.log(parts.join(" "))
})

/**
 * Minimal logger for development
 */
export const DevLoggerLayer = Logger.replace(Logger.defaultLogger, customLogger).pipe(
  Layer.merge(Logger.minimumLogLevel(LogLevel.Debug))
)

/**
 * Production logger with JSON output
 */
const jsonLogger = Logger.make(({ logLevel, message, annotations, spans, fiberId, date }) => {
  const spanArray = List.toArray(spans)
  console.log(
    JSON.stringify({
      timestamp: date.toISOString(),
      level: logLevel.label,
      fiberId: FiberId.threadName(fiberId),
      message,
      spans: spanArray.map((s: LogSpan.LogSpan) => s.label),
      ...annotations,
    })
  )
})

export const ProdLoggerLayer = Logger.replace(Logger.defaultLogger, jsonLogger).pipe(
  Layer.merge(Logger.minimumLogLevel(LogLevel.Info))
)

/**
 * Get the appropriate logger layer based on environment
 */
export const getLoggerLayer = (nodeEnv: string) =>
  nodeEnv === "production" ? ProdLoggerLayer : DevLoggerLayer

/**
 * Logging helpers for domain operations
 */
export const logInfo = (message: string, annotations?: Record<string, unknown>) =>
  annotations 
    ? Effect.logInfo(message).pipe(Effect.annotateLogs(annotations))
    : Effect.logInfo(message)

export const logError = (message: string, annotations?: Record<string, unknown>) =>
  annotations
    ? Effect.logError(message).pipe(Effect.annotateLogs(annotations))
    : Effect.logError(message)

export const logDebug = (message: string, annotations?: Record<string, unknown>) =>
  annotations
    ? Effect.logDebug(message).pipe(Effect.annotateLogs(annotations))
    : Effect.logDebug(message)

export const logWarning = (message: string, annotations?: Record<string, unknown>) =>
  annotations
    ? Effect.logWarning(message).pipe(Effect.annotateLogs(annotations))
    : Effect.logWarning(message)
