import { makeExecutableSchema } from "@graphql-tools/schema"
import type { DocumentNode, GraphQLSchema } from "graphql"
import type { IResolvers } from "@graphql-tools/utils"
import { gql } from "graphql-tag"

// Import all schema modules
import * as ErrorSchema from "./types/error.schema.js"
import * as UserSchema from "./types/user.schema.js"
import * as QuerySchema from "./types/query.schema.js"
import * as MutationSchema from "./types/mutation.schema.js"
import * as TasksSchema from "./types/tasks.schema.js"

/**
 * Combine all schema modules following the hyper63 pattern.
 * Each module exports typeDefs and resolvers.
 */

interface SchemaModule {
  typeDefs: DocumentNode
  resolvers: IResolvers
  transformer?: (schema: GraphQLSchema) => GraphQLSchema
}

const modules: SchemaModule[] = [
  ErrorSchema,
  UserSchema,
  QuerySchema,
  MutationSchema,
  TasksSchema,
]

// Collect all type definitions
const typeDefs = modules.map((m) => m.typeDefs || gql``)

// Collect all resolvers
const resolvers = modules.map((m) => m.resolvers || {})

// Collect all transformers (for directives, etc.)
const transformers = modules
  .map(({ transformer = (s: GraphQLSchema) => s }) => transformer)
  .reduce(
    (cur, next) => (schema: GraphQLSchema) => next(cur(schema)),
    (s: GraphQLSchema) => s
  )

/**
 * The complete GraphQL schema, assembled from all modules
 * and wrapped with any transformers (like directive implementations).
 */
export const schema = transformers(
  makeExecutableSchema({
    typeDefs,
    resolvers,
    inheritResolversFromInterfaces: true,
  })
)

export type { GraphQLContext } from "./context.js"

