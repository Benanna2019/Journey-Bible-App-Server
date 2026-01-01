import { Context, Effect, Layer, Config } from "effect"
import { UnauthorizedError } from "../errors/index.js"
import type { Actor } from "../models/user.js"

/**
 * Clerk authentication service.
 * Verifies JWTs from Clerk and extracts user information.
 * 
 * In a full implementation, you'd use @clerk/backend or jose for JWT verification.
 * This provides the Effect-based interface for the auth layer.
 */

export interface ClerkAuthService {
  /**
   * Verify a JWT token and return the decoded claims
   */
  readonly verifyToken: (
    token: string
  ) => Effect.Effect<ClerkTokenClaims, UnauthorizedError>

  /**
   * Extract actor information from token claims
   */
  readonly getActor: (claims: ClerkTokenClaims) => Effect.Effect<Actor, UnauthorizedError>

  /**
   * Convenience method: verify token and get actor in one step
   */
  readonly authenticate: (token: string) => Effect.Effect<Actor, UnauthorizedError>
}

export interface ClerkTokenClaims {
  sub: string // Clerk user ID
  email?: string
  email_verified?: boolean
  name?: string
  picture?: string
  iat?: number
  exp?: number
  // Clerk-specific claims
  azp?: string // Authorized party
  org_id?: string // Organization ID if using orgs
  org_role?: string // Role within org
}

// Service tag
export class ClerkAuth extends Context.Tag("ClerkAuth")<
  ClerkAuth,
  ClerkAuthService
>() {}

// Configuration
export interface ClerkAuthConfig {
  readonly secretKey: string
  readonly jwksUrl?: string
}

/**
 * Create a ClerkAuth layer.
 * 
 * Note: For production, you should use proper JWT verification with JWKS.
 * This implementation provides the structure - you'll need to add
 * jose or @clerk/backend for actual verification.
 */
export const makeClerkAuthLayer = (config: ClerkAuthConfig) => {
  const service: ClerkAuthService = {
    verifyToken: (token: string) =>
      Effect.tryPromise({
        try: async () => {
          // In production, use jose or @clerk/backend to verify:
          // import { verifyToken } from "@clerk/backend"
          // const claims = await verifyToken(token, { secretKey: config.secretKey })
          
          // For now, decode without verification (DEV ONLY!)
          // In production, ALWAYS verify the signature
          const parts = token.split(".")
          if (parts.length !== 3) {
            throw new Error("Invalid JWT format")
          }

          const payload = JSON.parse(
            Buffer.from(parts[1]!, "base64url").toString("utf-8")
          )

          // Check expiration
          if (payload.exp && payload.exp * 1000 < Date.now()) {
            throw new Error("Token expired")
          }

          return payload as ClerkTokenClaims
        },
        catch: (error) =>
          new UnauthorizedError({
            message: error instanceof Error ? error.message : "Invalid token",
          }),
      }),

    getActor: (claims: ClerkTokenClaims) =>
      Effect.succeed({
        clerkUserId: claims.sub,
        email: claims.email as any, // Schema will validate
        isAdmin: claims.org_role === "admin",
      } satisfies Partial<Actor> as Actor),

    authenticate: (token: string) =>
      Effect.gen(function* () {
        const claims = yield* service.verifyToken(token)
        return yield* service.getActor(claims)
      }),
  }

  return Layer.succeed(ClerkAuth, service)
}

/**
 * Create ClerkAuth layer from Effect Config.
 */
export const ClerkAuthLive = Layer.effect(
  ClerkAuth,
  Effect.gen(function* () {
    const secretKey = yield* Config.string("CLERK_SECRET_KEY")

    const service: ClerkAuthService = {
      verifyToken: (token: string) =>
        Effect.tryPromise({
          try: async () => {
            // Decode JWT (add proper verification in production!)
            const parts = token.split(".")
            if (parts.length !== 3) {
              throw new Error("Invalid JWT format")
            }

            const payload = JSON.parse(
              Buffer.from(parts[1]!, "base64url").toString("utf-8")
            )

            if (payload.exp && payload.exp * 1000 < Date.now()) {
              throw new Error("Token expired")
            }

            return payload as ClerkTokenClaims
          },
          catch: (error) =>
            new UnauthorizedError({
              message: error instanceof Error ? error.message : "Invalid token",
            }),
        }),

      getActor: (claims: ClerkTokenClaims) =>
        Effect.succeed({
          clerkUserId: claims.sub,
          email: claims.email as any,
          isAdmin: claims.org_role === "admin",
        } satisfies Partial<Actor> as Actor),

      authenticate: (token: string) =>
        Effect.gen(function* () {
          const claims = yield* service.verifyToken(token)
          return yield* service.getActor(claims)
        }),
    }

    return service
  })
)

/**
 * Helper to extract bearer token from Authorization header
 */
export const extractBearerToken = (
  authHeader: string | undefined
): Effect.Effect<string, UnauthorizedError> => {
  if (!authHeader) {
    return Effect.fail(new UnauthorizedError({ message: "Missing Authorization header" }))
  }

  const parts = authHeader.split(" ")
  if (parts.length !== 2 || parts[0]?.toLowerCase() !== "bearer") {
    return Effect.fail(new UnauthorizedError({ message: "Invalid Authorization header format" }))
  }

  const token = parts[1]
  if (!token) {
    return Effect.fail(new UnauthorizedError({ message: "Missing token" }))
  }

  return Effect.succeed(token)
}

