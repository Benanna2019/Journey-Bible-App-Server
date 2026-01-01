import { gql } from "graphql-tag"
import { Effect } from "effect"
import type { GraphQLContext } from "../context.js"
import { UserApiService } from "../../domain/apis/user-api.js"
import { ClerkAuth, extractBearerToken } from "../../domain/effects/clerk-auth.js"
import type { Id, CreateUserInput, UpdateUserInput } from "../../domain/models/user.js"

/**
 * Root Mutation type definitions and resolvers.
 */

export const typeDefs = gql`
  type Mutation {
    """
    Create a new user account
    """
    createUser(input: CreateUserInput!): CreateUserResult!

    """
    Update the current user's profile
    """
    updateMe(input: UpdateUserInput!): UpdateUserResult!

    """
    Update a user by ID (admin only)
    """
    updateUser(id: ID!, input: UpdateUserInput!): UpdateUserResult!
  }
`

export const resolvers = {
  Mutation: {
    createUser: async (
      _parent: undefined,
      args: { input: CreateUserInput },
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const auth = yield* ClerkAuth
        const userApi = yield* UserApiService

        // Verify authentication
        const authHeader = context.request.headers.get("authorization")
        const token = yield* extractBearerToken(authHeader ?? undefined)
        yield* auth.verifyToken(token)

        // Create the user
        const user = yield* userApi.create(args.input as any)
        return user
      })

      return context.runEffect(program)
    },

    updateMe: async (
      _parent: undefined,
      args: { input: UpdateUserInput },
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const auth = yield* ClerkAuth
        const userApi = yield* UserApiService

        // Get auth token and authenticate
        const authHeader = context.request.headers.get("authorization")
        const token = yield* extractBearerToken(authHeader ?? undefined)
        const actor = yield* auth.authenticate(token)

        // Get current user
        const currentUser = yield* userApi.getOrCreateFromAuth(actor)

        // Update the user
        const user = yield* userApi.update(currentUser._id, args.input as any)
        return user
      })

      return context.runEffect(program)
    },

    updateUser: async (
      _parent: undefined,
      args: { id: string; input: UpdateUserInput },
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const auth = yield* ClerkAuth
        const userApi = yield* UserApiService

        // Verify authentication
        const authHeader = context.request.headers.get("authorization")
        const token = yield* extractBearerToken(authHeader ?? undefined)
        yield* auth.verifyToken(token)

        // TODO: Add admin check here
        // const actor = yield* auth.authenticate(token)
        // if (!actor.isAdmin) {
        //   return yield* Effect.fail(new ForbiddenError({}))
        // }

        // Update the user
        const user = yield* userApi.update(args.id as Id, args.input as any)
        return user
      })

      return context.runEffect(program)
    },
  },
}

