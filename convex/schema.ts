import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Users table - synced with Clerk authentication
  users: defineTable({
    email: v.string(),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    clerkUserId: v.string(), // Clerk's user ID for auth mapping
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_id", ["clerkUserId"])
    .index("by_email", ["email"]),

  // Tasks table (sample/test data)
  tasks: defineTable({
    text: v.string(),
    isCompleted: v.boolean(),
  }),
});

