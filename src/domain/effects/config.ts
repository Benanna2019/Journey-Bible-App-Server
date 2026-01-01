import { Config, ConfigError, Effect, Layer, Option } from "effect"

/**
 * Application configuration using Effect's Config module.
 * Config provides type-safe, composable configuration with
 * automatic environment variable loading and validation.
 */

// Server configuration
export const ServerConfig = {
  port: Config.number("PORT").pipe(Config.withDefault(4000)),
  host: Config.string("HOST").pipe(Config.withDefault("0.0.0.0")),
  nodeEnv: Config.string("NODE_ENV").pipe(Config.withDefault("development")),
}

// Convex configuration
export const ConvexConfig = {
  deploymentUrl: Config.string("CONVEX_DEPLOYMENT_URL"),
  // For server-side access, we use the deploy key (optional)
  deployKey: Config.option(Config.string("CONVEX_DEPLOY_KEY")),
}

// Clerk configuration for JWT verification
export const ClerkConfig = {
  secretKey: Config.string("CLERK_SECRET_KEY"),
  publishableKey: Config.option(Config.string("CLERK_PUBLISHABLE_KEY")),
  // JWKS URL for verifying JWTs
  jwksUrl: Config.string("CLERK_JWKS_URL").pipe(
    Config.withDefault("https://api.clerk.dev/.well-known/jwks.json")
  ),
}

// Combined app configuration
export const AppConfig = Config.all({
  server: Config.all(ServerConfig),
  convex: Config.all(ConvexConfig),
  clerk: Config.all(ClerkConfig),
})

export type AppConfigType = Config.Config.Success<typeof AppConfig>

/**
 * Load configuration as an Effect.
 * This will fail with ConfigError if required values are missing.
 * 
 * Usage: const config = yield* loadConfig
 */
export const loadConfig: Effect.Effect<AppConfigType, ConfigError.ConfigError> = AppConfig
