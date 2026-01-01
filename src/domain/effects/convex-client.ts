import { Context, Effect, Layer, Config, Option } from "effect"
import { ConvexError } from "../errors/index.js"

/**
 * Convex HTTP API client service.
 * Uses Convex's HTTP API for server-side access (no WebSocket needed).
 * 
 * The HTTP API endpoints:
 * - POST /api/query - Run a query function
 * - POST /api/mutation - Run a mutation function
 * - POST /api/action - Run an action function
 */

// Types for Convex HTTP API
export interface ConvexQueryArgs {
  path: string // Function path like "users:get"
  args: Record<string, unknown>
}

export interface ConvexMutationArgs {
  path: string
  args: Record<string, unknown>
}

export interface ConvexActionArgs {
  path: string
  args: Record<string, unknown>
}

// Convex client interface
export interface ConvexClient {
  /**
   * Run a Convex query function
   */
  readonly query: <T>(args: ConvexQueryArgs) => Effect.Effect<T, ConvexError>

  /**
   * Run a Convex mutation function
   */
  readonly mutation: <T>(args: ConvexMutationArgs) => Effect.Effect<T, ConvexError>

  /**
   * Run a Convex action function
   */
  readonly action: <T>(args: ConvexActionArgs) => Effect.Effect<T, ConvexError>
}

// Service tag
export class ConvexClientService extends Context.Tag("ConvexClientService")<
  ConvexClientService,
  ConvexClient
>() {}

// Configuration for the client
export interface ConvexClientConfig {
  readonly deploymentUrl: string
  readonly deployKey?: string
}

/**
 * Create a Convex client layer with the given configuration.
 */
export const makeConvexClientLayer = (config: ConvexClientConfig) => {
  const baseUrl = config.deploymentUrl.replace(/\/$/, "")

  const makeRequest = <T>(
    endpoint: string,
    path: string,
    args: Record<string, unknown>
  ): Effect.Effect<T, ConvexError> =>
    Effect.tryPromise({
      try: async () => {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        }

        // Add deploy key for admin access if available
        if (config.deployKey) {
          headers["Authorization"] = `Convex ${config.deployKey}`
        }

        const response = await fetch(`${baseUrl}${endpoint}`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            path,
            args,
            format: "json",
          }),
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Convex API error (${response.status}): ${errorText}`)
        }

        const result = await response.json()
        
        // Convex wraps the result in a "value" field for JSON format
        if (result.status === "success") {
          return result.value as T
        } else {
          throw new Error(result.errorMessage || "Unknown Convex error")
        }
      },
      catch: (error) =>
        new ConvexError({
          message: error instanceof Error ? error.message : String(error),
          cause: error,
        }),
    })

  const client: ConvexClient = {
    query: <T>({ path, args }: ConvexQueryArgs) =>
      makeRequest<T>("/api/query", path, args),

    mutation: <T>({ path, args }: ConvexMutationArgs) =>
      makeRequest<T>("/api/mutation", path, args),

    action: <T>({ path, args }: ConvexActionArgs) =>
      makeRequest<T>("/api/action", path, args),
  }

  return Layer.succeed(ConvexClientService, client)
}

/**
 * Create Convex client layer from Effect Config.
 */
export const ConvexClientLive = Layer.effect(
  ConvexClientService,
  Effect.gen(function* () {
    const deploymentUrl = yield* Config.string("CONVEX_DEPLOYMENT_URL")
    const deployKeyOption = yield* Config.option(Config.string("CONVEX_DEPLOY_KEY"))
    const deployKey = Option.getOrUndefined(deployKeyOption)

    const baseUrl = deploymentUrl.replace(/\/$/, "")

    const makeRequest = <T>(
      endpoint: string,
      path: string,
      args: Record<string, unknown>
    ): Effect.Effect<T, ConvexError> =>
      Effect.tryPromise({
        try: async () => {
          const headers: Record<string, string> = {
            "Content-Type": "application/json",
          }

          if (deployKey) {
            headers["Authorization"] = `Convex ${deployKey}`
          }

          const response = await fetch(`${baseUrl}${endpoint}`, {
            method: "POST",
            headers,
            body: JSON.stringify({ path, args, format: "json" }),
          })

          if (!response.ok) {
            const errorText = await response.text()
            throw new Error(`Convex API error (${response.status}): ${errorText}`)
          }

          const result = await response.json()
          if (result.status === "success") {
            return result.value as T
          }
          throw new Error(result.errorMessage || "Unknown Convex error")
        },
        catch: (error) =>
          new ConvexError({
            message: error instanceof Error ? error.message : String(error),
            cause: error,
          }),
      })

    return {
      query: <T>({ path, args }: ConvexQueryArgs) =>
        makeRequest<T>("/api/query", path, args),
      mutation: <T>({ path, args }: ConvexMutationArgs) =>
        makeRequest<T>("/api/mutation", path, args),
      action: <T>({ path, args }: ConvexActionArgs) =>
        makeRequest<T>("/api/action", path, args),
    } satisfies ConvexClient
  })
)

