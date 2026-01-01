import { Effect, Context, Layer, Schema } from "effect"
import { ConvexClientService } from "../effects/convex-client.js"
import { ClerkAuth } from "../effects/clerk-auth.js"
import { 
  UserNotFoundError, 
  UserAlreadyExistsError, 
  ConvexError,
  UnauthorizedError 
} from "../errors/index.js"
import { 
  type User, 
  type CreateUserInput, 
  type UpdateUserInput,
  UserSchema,
  IdSchema,
  type Id,
  type Actor
} from "../models/user.js"

/**
 * User API - Domain service for user operations.
 * 
 * This follows the clean architecture pattern:
 * - APIs contain business logic
 * - They depend on effects (Convex, Auth) via Effect's dependency injection
 * - All operations return Effect types for composability
 */

export interface UserApi {
  /**
   * Find a user by their internal ID
   */
  readonly findById: (id: Id) => Effect.Effect<
    User,
    UserNotFoundError | ConvexError
  >

  /**
   * Find a user by their Clerk user ID
   */
  readonly findByClerkId: (clerkUserId: string) => Effect.Effect<
    User | null,
    ConvexError
  >

  /**
   * Create a new user
   */
  readonly create: (input: CreateUserInput) => Effect.Effect<
    User,
    UserAlreadyExistsError | ConvexError
  >

  /**
   * Update an existing user
   */
  readonly update: (
    id: Id,
    input: UpdateUserInput
  ) => Effect.Effect<User, UserNotFoundError | ConvexError>

  /**
   * Get or create a user from authentication (for sign-up/sign-in flow)
   */
  readonly getOrCreateFromAuth: (actor: Actor) => Effect.Effect<
    User,
    ConvexError
  >

  /**
   * List all users (admin only in real app)
   */
  readonly list: (options?: {
    limit?: number
    cursor?: string
  }) => Effect.Effect<{ users: User[]; cursor?: string }, ConvexError>
}

// Service tag
export class UserApiService extends Context.Tag("UserApiService")<
  UserApiService,
  UserApi
>() {}

/**
 * Create the UserApi implementation.
 * Uses Convex client to interact with the database.
 */
export const UserApiLive = Layer.effect(
  UserApiService,
  Effect.gen(function* () {
    const convex = yield* ConvexClientService

    const api: UserApi = {
      findById: (id) =>
        Effect.gen(function* () {
          yield* Effect.logDebug("Finding user by ID").pipe(
            Effect.annotateLogs({ userId: id })
          )

          const result = yield* convex.query<User | null>({
            path: "users:getById",
            args: { id },
          })

          if (!result) {
            return yield* Effect.fail(new UserNotFoundError({ userId: id }))
          }

          return result
        }),

      findByClerkId: (clerkUserId) =>
        Effect.gen(function* () {
          yield* Effect.logDebug("Finding user by Clerk ID").pipe(
            Effect.annotateLogs({ clerkUserId })
          )

          return yield* convex.query<User | null>({
            path: "users:getByClerkId",
            args: { clerkUserId },
          })
        }),

      create: (input) =>
        Effect.gen(function* () {
          yield* Effect.logInfo("Creating new user").pipe(
            Effect.annotateLogs({ email: input.email })
          )

          // Check if user already exists
          const existing = yield* api.findByClerkId(input.clerkUserId)
          if (existing) {
            return yield* Effect.fail(
              new UserAlreadyExistsError({ email: input.email as string })
            )
          }

          const now = Date.now()
          const user = yield* convex.mutation<User>({
            path: "users:create",
            args: {
              ...input,
              createdAt: now,
              updatedAt: now,
            },
          })

          yield* Effect.logInfo("User created successfully").pipe(
            Effect.annotateLogs({ userId: user._id })
          )

          return user
        }),

      update: (id, input) =>
        Effect.gen(function* () {
          yield* Effect.logInfo("Updating user").pipe(
            Effect.annotateLogs({ userId: id })
          )

          // First check if user exists
          yield* api.findById(id)

          const user = yield* convex.mutation<User>({
            path: "users:update",
            args: {
              id,
              ...input,
              updatedAt: Date.now(),
            },
          })

          return user
        }),

      getOrCreateFromAuth: (actor) =>
        Effect.gen(function* () {
          yield* Effect.logDebug("Getting or creating user from auth").pipe(
            Effect.annotateLogs({ clerkUserId: actor.clerkUserId })
          )

          // Try to find existing user
          const existing = yield* api.findByClerkId(actor.clerkUserId)
          if (existing) {
            return existing
          }

          // Create new user from auth info
          const now = Date.now()
          const user = yield* convex.mutation<User>({
            path: "users:create",
            args: {
              clerkUserId: actor.clerkUserId,
              email: actor.email,
              createdAt: now,
              updatedAt: now,
            },
          })

          yield* Effect.logInfo("Created new user from auth").pipe(
            Effect.annotateLogs({ userId: user._id })
          )

          return user
        }),

      list: (options = {}) =>
        Effect.gen(function* () {
          yield* Effect.logDebug("Listing users")

          const result = yield* convex.query<{ users: User[]; cursor?: string }>({
            path: "users:list",
            args: {
              limit: options.limit ?? 50,
              cursor: options.cursor,
            },
          })

          return result
        }),
    }

    return api
  })
)

