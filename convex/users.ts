import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Get a user by their internal Convex ID
 */
export const getById = query({
  args: { id: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

/**
 * Get a user by their Clerk user ID
 */
export const getByClerkId = query({
  args: { clerkUserId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkUserId", args.clerkUserId))
      .first();
  },
});

/**
 * List users with optional pagination
 */
export const list = query({
  args: {
    limit: v.optional(v.number()),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 50;
    
    let query = ctx.db.query("users").order("desc");
    
    // Simple pagination - in production you'd use proper cursor-based pagination
    const users = await query.take(limit);
    
    return {
      users,
      cursor: users.length === limit ? users[users.length - 1]?._id : undefined,
    };
  },
});

/**
 * Create a new user
 */
export const create = mutation({
  args: {
    email: v.string(),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    clerkUserId: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await ctx.db.insert("users", {
      email: args.email,
      name: args.name,
      avatarUrl: args.avatarUrl,
      clerkUserId: args.clerkUserId,
      createdAt: args.createdAt,
      updatedAt: args.updatedAt,
    });
    
    // Return the created user
    return await ctx.db.get(userId);
  },
});

/**
 * Update an existing user
 */
export const update = mutation({
  args: {
    id: v.id("users"),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    updatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    
    await ctx.db.patch(id, updates);
    
    return await ctx.db.get(id);
  },
});

/**
 * Seed some test users (for development)
 */
export const seed = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    
    const testUsers = [
      {
        email: "john@example.com",
        name: "John Doe",
        avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=john",
        clerkUserId: "user_test_john",
        createdAt: now,
        updatedAt: now,
      },
      {
        email: "jane@example.com", 
        name: "Jane Smith",
        avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=jane",
        clerkUserId: "user_test_jane",
        createdAt: now,
        updatedAt: now,
      },
      {
        email: "bob@example.com",
        name: "Bob Wilson",
        avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=bob",
        clerkUserId: "user_test_bob",
        createdAt: now,
        updatedAt: now,
      },
    ];

    const createdIds = [];
    for (const user of testUsers) {
      // Check if user already exists
      const existing = await ctx.db
        .query("users")
        .withIndex("by_clerk_id", (q) => q.eq("clerkUserId", user.clerkUserId))
        .first();
      
      if (!existing) {
        const id = await ctx.db.insert("users", user);
        createdIds.push(id);
      }
    }

    return { created: createdIds.length, message: `Seeded ${createdIds.length} users` };
  },
});

