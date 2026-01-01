import { Effect, Config, Option } from "effect"
import { createHttpServer, shutdownServer, type ServerConfig } from "./http/index.js"
import { getLoggerLayer } from "./domain/effects/logger.js"

/**
 * Journey Bible GraphQL Server
 * 
 * Entry point that:
 * 1. Loads configuration from environment
 * 2. Sets up logging
 * 3. Creates and starts the HTTP server
 * 4. Handles graceful shutdown
 */

const main = Effect.gen(function* () {
  yield* Effect.logInfo("Starting Journey Bible Server...")

  // Load configuration from environment
  // Config values are directly yieldable - no Effect.config() needed
  const port = yield* Config.number("PORT").pipe(Config.withDefault(4000))
  const host = yield* Config.string("HOST").pipe(Config.withDefault("0.0.0.0"))
  const nodeEnv = yield* Config.string("NODE_ENV").pipe(Config.withDefault("development"))
  const convexDeploymentUrl = yield* Config.string("CONVEX_DEPLOYMENT_URL").pipe(
    Config.withDefault("http://localhost:3001")
  )
  const convexDeployKeyOption = yield* Config.option(Config.string("CONVEX_DEPLOY_KEY"))
  const clerkSecretKey = yield* Config.string("CLERK_SECRET_KEY").pipe(
    Config.withDefault("sk_test_placeholder")
  )

  const config: ServerConfig = {
    port,
    host,
    nodeEnv,
    convexDeploymentUrl,
    convexDeployKey: Option.getOrUndefined(convexDeployKeyOption) || '',
    clerkSecretKey,
  }

  yield* Effect.logInfo("Configuration loaded").pipe(
    Effect.annotateLogs({
      nodeEnv: config.nodeEnv,
      port: config.port,
      host: config.host,
    })
  )

  // Start the server
  const server = yield* createHttpServer(config)

  // Setup graceful shutdown
  yield* Effect.addFinalizer(() =>
    Effect.gen(function* () {
      yield* Effect.logInfo("Shutting down server...")
      yield* shutdownServer(server).pipe(Effect.orDie)
      yield* Effect.logInfo("Server shutdown complete")
    })
  )

  // Keep the server running
  yield* Effect.never
})

// Determine log layer based on NODE_ENV
const envNodeEnv = process.env["NODE_ENV"] ?? "development"
const LoggerLayer = getLoggerLayer(envNodeEnv)

// Run the main program
const runnable = main.pipe(
  Effect.scoped,
  Effect.provide(LoggerLayer),
  Effect.tapErrorCause((cause) =>
    Effect.logError("Server crashed", { cause: String(cause) })
  )
)

// Execute - cast to resolve type inference issues with layers
Effect.runPromise(runnable as Effect.Effect<void, unknown, never>).catch((error) => {
  console.error("Fatal error:", error)
  process.exit(1)
})
