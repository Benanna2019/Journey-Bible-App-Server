import { gql } from "graphql-tag"
import { Effect } from "effect"
import type { GraphQLContext } from "../context.js"
import { ConvexClientService } from "../../domain/effects/convex-client.js"

/**
 * Tasks GraphQL schema - simple test endpoint for Convex connection
 */

export const typeDefs = gql`
  type Task {
    _id: ID!
    text: String!
    isCompleted: Boolean!
  }

  extend type Query {
    """
    List all tasks - no auth required (for testing)
    """
    tasks: [Task!]!
  }

  extend type Mutation {
    """
    Create a new task
    """
    createTask(text: String!): Task!

    """
    Toggle task completion
    """
    toggleTask(id: ID!): Task
  }
`

// Task type from Convex
interface ConvexTask {
  _id: string
  _creationTime: number
  text: string
  isCompleted: boolean
}

export const resolvers = {
  Query: {
    tasks: async (
      _parent: undefined,
      _args: undefined,
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const convex = yield* ConvexClientService

        yield* Effect.logInfo("Fetching tasks from Convex")

        const tasks = yield* convex.query<ConvexTask[]>({
          path: "tasks:get",
          args: {},
        })

        yield* Effect.logInfo(`Found ${tasks.length} tasks`)

        return tasks
      })

      return context.runEffect(program)
    },
  },

  Mutation: {
    createTask: async (
      _parent: undefined,
      args: { text: string },
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const convex = yield* ConvexClientService

        yield* Effect.logInfo("Creating task").pipe(
          Effect.annotateLogs({ text: args.text })
        )

        const taskId = yield* convex.mutation<string>({
          path: "tasks:create",
          args: { text: args.text, isCompleted: false },
        })

        // Fetch the created task
        const task = yield* convex.query<ConvexTask | null>({
          path: "tasks:getById",
          args: { id: taskId },
        })

        return task
      })

      return context.runEffect(program)
    },

    toggleTask: async (
      _parent: undefined,
      args: { id: string },
      context: GraphQLContext
    ) => {
      const program = Effect.gen(function* () {
        const convex = yield* ConvexClientService

        yield* Effect.logInfo("Toggling task").pipe(
          Effect.annotateLogs({ taskId: args.id })
        )

        const task = yield* convex.mutation<ConvexTask | null>({
          path: "tasks:toggle",
          args: { id: args.id },
        })

        return task
      })

      return context.runEffect(program)
    },
  },

  Task: {
    _id: (task: ConvexTask) => task._id,
    text: (task: ConvexTask) => task.text,
    isCompleted: (task: ConvexTask) => task.isCompleted,
  },
}

