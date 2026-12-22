/** True if `error` was caused by violating the named unique constraint. */
export const isUniqueViolation = (error: unknown, constraint: string) => violates(error, "23505", constraint);

/** True if `error` was caused by the named foreign key: the referenced row doesn't exist, or is in another workspace. */
export const isForeignKeyViolation = (error: unknown, constraint: string) => violates(error, "23503", constraint);

function violates(error: unknown, code: string, constraint: string): boolean {
  // Drizzle wraps the driver's error, so look through the chain of causes.
  for (let current = error; current instanceof Error; current = current.cause) {
    if ("code" in current && current.code === code) {
      return "constraint" in current && current.constraint === constraint;
    }
  }
  return false;
}
