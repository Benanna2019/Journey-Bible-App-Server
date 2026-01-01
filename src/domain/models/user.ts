import { Schema } from "effect"

/**
 * User domain model using Effect Schema for validation and parsing.
 * Schema provides both runtime validation and TypeScript types.
 */

// Common ID schema - could be a Convex ID
export const IdSchema = Schema.String.pipe(
  Schema.minLength(1),
  Schema.brand("Id")
)
export type Id = typeof IdSchema.Type

// Email schema with validation
export const EmailSchema = Schema.String.pipe(
  Schema.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  Schema.brand("Email")
)
export type Email = typeof EmailSchema.Type

// URL schema
export const UrlSchema = Schema.String.pipe(
  Schema.pattern(/^https?:\/\/.+/),
  Schema.brand("Url")
)
export type Url = typeof UrlSchema.Type

// Timestamp schema
export const TimestampSchema = Schema.Number.pipe(
  Schema.brand("Timestamp")
)
export type Timestamp = typeof TimestampSchema.Type

// Base document schema (shared across all models)
export const BaseDocSchema = Schema.Struct({
  _id: IdSchema,
  _creationTime: TimestampSchema.pipe(Schema.optional),
})

// User document schema (as stored in Convex)
export const UserDocSchema = Schema.Struct({
  _id: IdSchema,
  _creationTime: TimestampSchema.pipe(Schema.optional),
  email: EmailSchema,
  name: Schema.String.pipe(Schema.optional),
  avatarUrl: UrlSchema.pipe(Schema.optional),
  clerkUserId: Schema.String, // Clerk's user ID for auth mapping
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
})

export type UserDoc = typeof UserDocSchema.Type

// User domain model (may diverge from doc model over time)
export const UserSchema = UserDocSchema
export type User = typeof UserSchema.Type

// Input schema for creating a user
export const CreateUserInputSchema = Schema.Struct({
  email: EmailSchema,
  name: Schema.String.pipe(Schema.optional),
  avatarUrl: UrlSchema.pipe(Schema.optional),
  clerkUserId: Schema.String,
})
export type CreateUserInput = typeof CreateUserInputSchema.Type

// Input schema for updating a user
export const UpdateUserInputSchema = Schema.Struct({
  name: Schema.String.pipe(Schema.optional),
  avatarUrl: UrlSchema.pipe(Schema.optional),
})
export type UpdateUserInput = typeof UpdateUserInputSchema.Type

// Actor schema - represents the authenticated user making requests
export const ActorSchema = Schema.Struct({
  userId: IdSchema.pipe(Schema.optional),
  clerkUserId: Schema.String,
  email: EmailSchema.pipe(Schema.optional),
  isAdmin: Schema.Boolean.pipe(Schema.optional),
})
export type Actor = typeof ActorSchema.Type

