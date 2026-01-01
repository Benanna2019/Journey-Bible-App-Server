import { gql } from "graphql-tag"
import { Effect } from "effect"
import type { GraphQLContext } from "../context.js"
import { UserApiService } from "../../domain/apis/user-api.js"
import { ClerkAuth, extractBearerToken } from "../../domain/effects/clerk-auth.js"
import { ConvexClientService } from "../../domain/effects/convex-client.js"
import type { Id } from "../../domain/models/user.js"

/**
 * Root Query type definitions and resolvers.
 */

export const typeDefs = gql`
  type Query {
    """
    Get the currently authenticated user
    """
    me: UserResult!

    """
    Get a user by ID (requires authentication)
    """
    user(id: ID!): UserResult!

    """
    List users with pagination (admin only in production)
    """
    users(limit: Int, cursor: String): UserConnection!

    """
    Health check endpoint
    """
    health: String!

    """
    [DEV ONLY] List all users without authentication - for testing Convex connection
    """
    testUsers: [User!]!

    """
    [DEV ONLY] Seed test users into the database
    """
    seedUsers: SeedResult!
  }

  type SeedResult {
    created: Int!
    message: String!
  }
`

export const resolvers = {
  Query: {
    health: () => "OK",

    // DEV ONLY: Test query to verify Convex connection
    testUsers: async (
      _parent: undefined,
      _args: undefined,
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const convex = yield* ConvexClientService

        yield* Effect.logInfo("Fetching test users from Convex")

        const result = yield* convex.query<{ users: any[]; cursor?: string }>({
          path: "users:list",
          args: { limit: 50 },
        })

        yield* Effect.logInfo(`Found ${result.users.length} users`)

        return result.users
      })

      return context.runEffect(program)
    },

    // DEV ONLY: Seed test users
    seedUsers: async (
      _parent: undefined,
      _args: undefined,
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const convex = yield* ConvexClientService

        yield* Effect.logInfo("Seeding test users")

        const result = yield* convex.mutation<{ created: number; message: string }>({
          path: "users:seed",
          args: {},
        })

        yield* Effect.logInfo(result.message)

        return result
      })

      return context.runEffect(program)
    },

    me: async (
      _parent: undefined,
      _args: undefined,
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const auth = yield* ClerkAuth
        const userApi = yield* UserApiService

        // Get auth token from request
        const authHeader = context.request.headers.get("authorization")
        const token = yield* extractBearerToken(authHeader ?? undefined)
        
        // Authenticate and get/create user
        const actor = yield* auth.authenticate(token)
        const user = yield* userApi.getOrCreateFromAuth(actor)
        
        return user
      })

      return context.runEffect(program)
    },

    user: async (
      _parent: undefined,
      args: { id: string },
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const auth = yield* ClerkAuth
        const userApi = yield* UserApiService

        // Verify authentication
        const authHeader = context.request.headers.get("authorization")
        const token = yield* extractBearerToken(authHeader ?? undefined)
        yield* auth.verifyToken(token)

        // Fetch the user
        const user = yield* userApi.findById(args.id as Id)
        return user
      })

      return context.runEffect(program)
    },

    users: async (
      _parent: undefined,
      args: { limit?: number; cursor?: string },
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const auth = yield* ClerkAuth
        const userApi = yield* UserApiService

        // Verify authentication
        const authHeader = context.request.headers.get("authorization")
        const token = yield* extractBearerToken(authHeader ?? undefined)
        yield* auth.verifyToken(token)

        // List users - only include defined properties
        const options: { limit?: number; cursor?: string } = {}
        if (args.limit !== undefined) options.limit = args.limit
        if (args.cursor !== undefined) options.cursor = args.cursor
        
        const result = yield* userApi.list(options)

        return result
      })

      return context.runEffect(program)
    },
  },
}

