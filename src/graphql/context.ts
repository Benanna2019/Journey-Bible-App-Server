import { Effect, Runtime, Exit, Cause } from "effect"
import { GraphQLError } from "graphql"
import type { YogaInitialContext } from "graphql-yoga"
import { ConvexClientService } from "../domain/effects/convex-client.js"
import { ClerkAuth } from "../domain/effects/clerk-auth.js"
import { UserApiService } from "../domain/apis/user-api.js"
import { toDomainError, type DomainErrors } from "../domain/errors/index.js"

/**
 * GraphQL context that integrates Effect with graphql-yoga.
 * 
 * The context provides:
 * - Access to the raw request
 * - A runtime-bound Effect runner for resolvers
 * - Type-safe error handling that converts to GraphQL errors
 */

// The full service layer required by resolvers
export type ResolverRequirements = 
  | ConvexClientService 
  | ClerkAuth 
  | UserApiService

/**
 * The GraphQL context passed to all resolvers.
 */
export interface GraphQLContext extends YogaInitialContext {
  /**
   * Run an Effect program with all required services.
   * On success: returns the value
   * On failure: throws a GraphQL error (shows up in errors array)
   */
  runEffect: <A>(
    effect: Effect.Effect<A, any, ResolverRequirements>
  ) => Promise<A>
}

/**
 * Create a context factory with the given Effect runtime.
 * The runtime should have all required services provided.
 */
export const createContextFactory = (
  runtime: Runtime.Runtime<ResolverRequirements>
) => {
  return async (initialContext: YogaInitialContext): Promise<GraphQLContext> => {
    return {
      ...initialContext,
      runEffect: async <A>(
        effect: Effect.Effect<A, any, ResolverRequirements>
      ): Promise<A> => {
        const exit = await Runtime.runPromiseExit(runtime)(effect)
        
        return Exit.match(exit, {
          onSuccess: (value) => value,
          onFailure: (cause) => {
            // Extract error message from the cause
            let errorMessage = "An error occurred"
            let errorCode = "INTERNAL_ERROR"
            let status = 500

            if (cause._tag === "Fail") {
              const error = cause.error as DomainErrors
              errorMessage = "displayMessage" in error 
                ? (error as any).displayMessage 
                : error.message ?? errorMessage
              errorCode = error._tag
              status = error.status
            } else if (cause._tag === "Die") {
              const defect = cause.defect
              const domainError = toDomainError(defect)
              errorMessage = "displayMessage" in domainError 
                ? (domainError as any).displayMessage 
                : domainError.message ?? errorMessage
              errorCode = domainError._tag
              status = domainError.status
            } else if (cause._tag === "Interrupt") {
              errorMessage = "Operation was interrupted"
              errorCode = "INTERRUPTED"
            }

            // Log the full cause for debugging
            console.error("Effect error:", Cause.pretty(cause))

            // Throw a GraphQL error
            throw new GraphQLError(errorMessage, {
              extensions: {
                code: errorCode,
                status,
              },
            })
          },
        })
      },
    }
  }
}
