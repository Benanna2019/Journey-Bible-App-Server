import { gql } from "graphql-tag"
import type { GraphQLContext } from "../context.js"

/**
 * User GraphQL type definitions and resolvers.
 * 
 * Following the reference architecture pattern where each resolver
 * fetches its own data (dataloaders handle deduplication).
 */

export const typeDefs = gql`
  """
  A user in the Journey Bible application
  """
  type User {
    """
    Unique identifier for the user
    """
    _id: ID!

    """
    User's email address
    """
    email: String!

    """
    User's display name
    """
    name: String

    """
    URL to user's avatar image
    """
    avatarUrl: String

    """
    Clerk's user ID for authentication mapping
    """
    clerkUserId: String!

    """
    When the user was created (Unix timestamp)
    """
    createdAt: Float!

    """
    When the user was last updated (Unix timestamp)
    """
    updatedAt: Float!
  }

  """
  Input for creating a new user
  """
  input CreateUserInput {
    email: String!
    name: String
    avatarUrl: String
    clerkUserId: String!
  }

  """
  Input for updating a user
  """
  input UpdateUserInput {
    name: String
    avatarUrl: String
  }

  """
  Paginated list of users
  """
  type UserConnection {
    users: [User!]!
    cursor: String
  }

  """
  Result type for user queries that can fail
  """
  union UserResult = User | UserNotFoundError | UnauthorizedError

  """
  Result type for user creation
  """
  union CreateUserResult = User | UserAlreadyExistsError | ValidationError | UnauthorizedError

  """
  Result type for user update
  """
  union UpdateUserResult = User | UserNotFoundError | ValidationError | UnauthorizedError
`

export const resolvers = {
  User: {
    _id: (parent: { _id: string }) => parent._id,
    email: (parent: { email: string }) => parent.email,
    name: (parent: { name?: string }) => parent.name,
    avatarUrl: (parent: { avatarUrl?: string }) => parent.avatarUrl,
    clerkUserId: (parent: { clerkUserId: string }) => parent.clerkUserId,
    createdAt: (parent: { createdAt: number }) => parent.createdAt,
    updatedAt: (parent: { updatedAt: number }) => parent.updatedAt,
  },
  UserResult: {
    __resolveType(obj: { _tag?: string; _id?: string }) {
      if (obj._id) return "User"
      return obj._tag || "UnauthorizedError"
    },
  },
  CreateUserResult: {
    __resolveType(obj: { _tag?: string; _id?: string }) {
      if (obj._id) return "User"
      return obj._tag || "UnauthorizedError"
    },
  },
  UpdateUserResult: {
    __resolveType(obj: { _tag?: string; _id?: string }) {
      if (obj._id) return "User"
      return obj._tag || "UnauthorizedError"
    },
  },
}

