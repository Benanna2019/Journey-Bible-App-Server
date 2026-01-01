/**
 * Domain module - Contains all business logic, models, and effects.
 * 
 * This follows clean architecture principles:
 * - Models define the data structures and validation
 * - Errors define domain-specific error types
 * - Effects provide side-effect services (Convex, Auth, Logger)
 * - APIs contain the business logic
 */

export * from "./models/index.js"
export * from "./errors/index.js"
export * from "./effects/index.js"
export * from "./apis/index.js"

