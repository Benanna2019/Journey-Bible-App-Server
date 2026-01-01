import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Get all tasks
 */
export const get = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("tasks").collect();
  },
});

/**
 * Get a single task by ID
 */
export const getById = query({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

/**
 * Create a new task
 */
export const create = mutation({
  args: { 
    text: v.string(),
    isCompleted: v.boolean(),
  },
  handler: async (ctx, args) => {
    const taskId = await ctx.db.insert("tasks", {
      text: args.text,
      isCompleted: args.isCompleted,
    });
    return taskId;
  },
});

/**
 * Toggle task completion status
 */
export const toggle = mutation({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    const task = await ctx.db.get(args.id);
    if (!task) return null;
    
    await ctx.db.patch(args.id, {
      isCompleted: !task.isCompleted,
    });
    
    return await ctx.db.get(args.id);
  },
});
