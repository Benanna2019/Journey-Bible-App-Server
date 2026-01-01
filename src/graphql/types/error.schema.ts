import { gql } from "graphql-tag"

/**
 * GraphQL error types that map to domain errors.
 * Using a union type allows clients to handle specific error cases.
 */

export const typeDefs = gql`
  """
  Base interface for all error types
  """
  interface Error {
    message: String!
    status: Int!
  }

  """
  User was not found in the system
  """
  type UserNotFoundError implements Error {
    message: String!
    status: Int!
    userId: String!
  }

  """
  User already exists (e.g., email already registered)
  """
  type UserAlreadyExistsError implements Error {
    message: String!
    status: Int!
    email: String!
  }

  """
  Authentication failed or token is invalid
  """
  type UnauthorizedError implements Error {
    message: String!
    status: Int!
  }

  """
  User lacks permission for this operation
  """
  type ForbiddenError implements Error {
    message: String!
    status: Int!
  }

  """
  Input validation failed
  """
  type ValidationError implements Error {
    message: String!
    status: Int!
    field: String
  }

  """
  Generic server error
  """
  type InternalError implements Error {
    message: String!
    status: Int!
  }

  """
  Union of all possible error types for result patterns
  """
  union UserError = 
    | UserNotFoundError 
    | UserAlreadyExistsError 
    | UnauthorizedError 
    | ForbiddenError 
    | ValidationError 
    | InternalError
`

export const resolvers = {
  Error: {
    __resolveType(obj: { _tag?: string; type?: string }) {
      // Use _tag from Effect's Data.TaggedError
      return obj._tag || obj.type || "InternalError"
    },
  },
  UserError: {
    __resolveType(obj: { _tag?: string; type?: string }) {
      return obj._tag || obj.type || "InternalError"
    },
  },
}

