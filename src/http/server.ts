import { Effect, Layer } from "effect"
import { createYoga } from "graphql-yoga"

import { schema, createContextFactory, type ResolverRequirements } from "../graphql/index.js"
import { ConvexClientService } from "../domain/effects/convex-client.js"
import { ClerkAuth, type ClerkTokenClaims } from "../domain/effects/clerk-auth.js"
import { UserApiLive } from "../domain/apis/user-api.js"
import { ConvexError, UnauthorizedError } from "../domain/errors/index.js"
import type { Actor } from "../domain/models/user.js"

/**
 * HTTP Server setup using graphql-yoga with Effect integration.
 * Uses Bun's native HTTP server for optimal performance.
 * 
 * graphql-yoga is chosen because:
 * - Built-in support for subscriptions, file uploads, etc.
 * - Works with any HTTP server (Node, Bun, Deno, Workers)
 * - Excellent developer experience
 * - Works well with isograph on the frontend
 */

export interface ServerConfig {
  port: number
  host: string
  nodeEnv: string
  convexDeploymentUrl: string
  convexDeployKey?: string
  clerkSecretKey: string
}

/**
 * Create and start the GraphQL server using Bun.
 */
export const createHttpServer = (config: ServerConfig) => {
  return Effect.gen(function* () {
    yield* Effect.logInfo("Creating HTTP server").pipe(
      Effect.annotateLogs({ port: config.port, host: config.host })
    )

    // Build the service layer
    const ConvexLayer = Layer.succeed(ConvexClientService, {
      query: ({ path, args }) =>
        Effect.tryPromise({
          try: async () => {
            const headers: Record<string, string> = {
              "Content-Type": "application/json",
            }
            if (config.convexDeployKey) {
              headers["Authorization"] = `Convex ${config.convexDeployKey}`
            }

            const response = await fetch(
              `${config.convexDeploymentUrl}/api/query`,
              {
                method: "POST",
                headers,
                body: JSON.stringify({ path, args, format: "json" }),
              }
            )

            if (!response.ok) {
              throw new Error(`Convex error: ${await response.text()}`)
            }

            const result = await response.json()
            if (result.status === "success") return result.value
            throw new Error(result.errorMessage || "Unknown Convex error")
          },
          catch: (e) => new ConvexError({
            message: e instanceof Error ? e.message : String(e),
            cause: e,
          }),
        }),
      mutation: ({ path, args }) =>
        Effect.tryPromise({
          try: async () => {
            const headers: Record<string, string> = {
              "Content-Type": "application/json",
            }
            if (config.convexDeployKey) {
              headers["Authorization"] = `Convex ${config.convexDeployKey}`
            }

            const response = await fetch(
              `${config.convexDeploymentUrl}/api/mutation`,
              {
                method: "POST",
                headers,
                body: JSON.stringify({ path, args, format: "json" }),
              }
            )

            if (!response.ok) {
              throw new Error(`Convex error: ${await response.text()}`)
            }

            const result = await response.json()
            if (result.status === "success") return result.value
            throw new Error(result.errorMessage || "Unknown Convex error")
          },
          catch: (e) => new ConvexError({
            message: e instanceof Error ? e.message : String(e),
            cause: e,
          }),
        }),
      action: ({ path, args }) =>
        Effect.tryPromise({
          try: async () => {
            const headers: Record<string, string> = {
              "Content-Type": "application/json",
            }
            if (config.convexDeployKey) {
              headers["Authorization"] = `Convex ${config.convexDeployKey}`
            }

            const response = await fetch(
              `${config.convexDeploymentUrl}/api/action`,
              {
                method: "POST",
                headers,
                body: JSON.stringify({ path, args, format: "json" }),
              }
            )

            if (!response.ok) {
              throw new Error(`Convex error: ${await response.text()}`)
            }

            const result = await response.json()
            if (result.status === "success") return result.value
            throw new Error(result.errorMessage || "Unknown Convex error")
          },
          catch: (e) => new ConvexError({
            message: e instanceof Error ? e.message : String(e),
            cause: e,
          }),
        }),
    })

    // Define verifyToken and getActor as standalone functions to avoid `this` binding issues
    const verifyToken = (token: string) =>
      Effect.try({
        try: () => {
          const parts = token.split(".")
          if (parts.length !== 3) throw new Error("Invalid JWT")
          const payload = JSON.parse(atob(parts[1]!))
          if (payload.exp && payload.exp * 1000 < Date.now()) {
            throw new Error("Token expired")
          }
          return payload as ClerkTokenClaims
        },
        catch: (e) => new UnauthorizedError({
          message: e instanceof Error ? e.message : "Invalid token",
        }),
      })

    const getActor = (claims: ClerkTokenClaims): Effect.Effect<Actor, UnauthorizedError> =>
      Effect.succeed({
        clerkUserId: claims.sub,
        email: claims.email,
        isAdmin: claims.org_role === "admin",
      } as Actor)

    const ClerkLayer = Layer.succeed(ClerkAuth, {
      verifyToken,
      getActor,
      authenticate: (token: string) =>
        Effect.gen(function* () {
          const claims = yield* verifyToken(token)
          return yield* getActor(claims)
        }),
    })

    // Compose all layers
    // UserApiLive requires ConvexClientService, so we provide ConvexLayer TO it
    const UserApiWithDeps = UserApiLive.pipe(
      Layer.provide(ConvexLayer)
    )
    
    // Merge all services together for the runtime
    const MainLayer = Layer.mergeAll(
      ConvexLayer,
      ClerkLayer,
      UserApiWithDeps
    )

    // Create the runtime with all services
    const runtime = yield* Effect.runtime<ResolverRequirements>().pipe(
      Effect.provide(MainLayer as any)
    )

    // Create the context factory
    const contextFactory = createContextFactory(runtime as any)

    // Create graphql-yoga instance
    const yoga = createYoga({
      schema,
      context: contextFactory,
      graphqlEndpoint: "/graphql",
      landingPage: config.nodeEnv !== "production",
      cors: {
        origin: config.nodeEnv === "production" 
          ? ["https://your-app-domain.com"] // Configure for prod
          : "*",
        credentials: true,
        methods: ["GET", "POST", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
      },
    })

    // Create Bun HTTP server
    const server = Bun.serve({
      port: config.port,
      hostname: config.host,
      fetch: yoga.fetch,
    })

    yield* Effect.logInfo(
      `🚀 GraphQL server ready at http://${config.host}:${config.port}/graphql`
    )

    // Return server for potential cleanup
    return server
  })
}

/**
 * Graceful shutdown handler for Bun server
 */
export const shutdownServer = (server: ReturnType<typeof Bun.serve>) =>
  Effect.sync(() => {
    server.stop()
  })
