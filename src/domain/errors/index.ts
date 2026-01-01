import { Data } from "effect"

/**
 * Domain-specific tagged errors using Effect's Data.TaggedError pattern.
 * These provide type-safe error handling with proper discriminated unions.
 */

// Base error interface for HTTP-compatible errors
export interface DomainError {
  readonly _tag: string
  readonly message: string
  readonly status: number
}

// User domain errors
export class UserNotFoundError extends Data.TaggedError("UserNotFoundError")<{
  readonly userId: string
  readonly message?: string
}> {
  readonly status = 404
  get displayMessage() {
    return this.message ?? `User with id ${this.userId} not found`
  }
}

export class UserAlreadyExistsError extends Data.TaggedError("UserAlreadyExistsError")<{
  readonly email: string
  readonly message?: string
}> {
  readonly status = 409
  get displayMessage() {
    return this.message ?? `User with email ${this.email} already exists`
  }
}

// Authentication errors
export class UnauthorizedError extends Data.TaggedError("UnauthorizedError")<{
  readonly message?: string
}> {
  readonly status = 401
  get displayMessage() {
    return this.message ?? "Unauthorized: Invalid or missing authentication"
  }
}

export class ForbiddenError extends Data.TaggedError("ForbiddenError")<{
  readonly message?: string
  readonly requiredPermission?: string
}> {
  readonly status = 403
  get displayMessage() {
    return this.message ?? "Forbidden: You don't have permission to perform this action"
  }
}

// Infrastructure errors
export class ConvexError extends Data.TaggedError("ConvexError")<{
  readonly message: string
  readonly cause?: unknown
}> {
  readonly status = 500
}

export class ValidationError extends Data.TaggedError("ValidationError")<{
  readonly message: string
  readonly field?: string
  readonly issues?: readonly string[]
}> {
  readonly status = 400
}

// Generic catch-all error
export class InternalError extends Data.TaggedError("InternalError")<{
  readonly message?: string
  readonly cause?: unknown
}> {
  readonly status = 500
  get displayMessage() {
    return this.message ?? "An internal error occurred"
  }
}

// Union type of all domain errors for exhaustive handling
export type DomainErrors =
  | UserNotFoundError
  | UserAlreadyExistsError
  | UnauthorizedError
  | ForbiddenError
  | ConvexError
  | ValidationError
  | InternalError

/**
 * Helper to convert any error to a domain error
 */
export const toDomainError = (error: unknown): DomainErrors => {
  if (error instanceof UserNotFoundError) return error
  if (error instanceof UserAlreadyExistsError) return error
  if (error instanceof UnauthorizedError) return error
  if (error instanceof ForbiddenError) return error
  if (error instanceof ConvexError) return error
  if (error instanceof ValidationError) return error
  if (error instanceof InternalError) return error

  if (error instanceof Error) {
    return new InternalError({ message: error.message, cause: error })
  }

  return new InternalError({ message: String(error), cause: error })
}

